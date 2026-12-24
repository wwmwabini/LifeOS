"""Business logic and domain services for Berean Study Log."""

from django.db import transaction
from django.utils import timezone

from .constants import (
    BIBLE_BOOKS,
    BIBLE_BOOK_CHAPTERS,
    TOTAL_BIBLE_CHAPTERS,
    normalize_chapters,
)
from .models import (
    BibleBook,
    DailyStudyCheck,
    MorningRoutineItem,
    ReadingProgress,
    ReadingRound,
    RoutineRule,
    SeizeTheDaySettings,
    StudySession,
    TimetableEntry,
    WeeklyStudySlot,
)
from .seize_the_day_defaults import (
    DEFAULT_DAILY_GOAL,
    DEFAULT_MORNING_ROUTINE,
    DEFAULT_ROUTINE_RULES,
    DEFAULT_SUBTITLE,
    DEFAULT_TRACKER_END,
    DEFAULT_TRACKER_START,
    DEFAULT_TRACKER_TITLE,
    DEFAULT_WEEKLY_SLOTS,
)


def seed_bible_books() -> tuple[int, int]:
    """Idempotently create or update all 66 canonical Bible books.

    Returns a ``(created_count, updated_count)`` tuple.
    """
    created = 0
    updated = 0
    for item in BIBLE_BOOKS:
        _, was_created = BibleBook.objects.update_or_create(
            id=item['id'],
            defaults={
                'order': item['order'],
                'name': item['name'],
                'short_name': item['short_name'],
                'chapters': item['chapters'],
                'testament': item['testament'],
                'category': item['category'],
            },
        )
        if was_created:
            created += 1
        else:
            updated += 1
    return created, updated


def ensure_bible_book(book_id: str) -> BibleBook:
    """Return the BibleBook row, seeding the catalog first if empty."""
    book = BibleBook.objects.filter(id=book_id).first()
    if book is None:
        seed_bible_books()
        book = BibleBook.objects.get(id=book_id)
    return book


def get_or_create_active_round(user) -> ReadingRound:
    """Return the user's current active reading round, creating #1 if none."""
    active = (
        ReadingRound.objects.filter(user=user, is_active=True)
        .order_by('-round_number')
        .first()
    )
    if active is not None:
        return active

    last_round = (
        ReadingRound.objects.filter(user=user)
        .order_by('-round_number')
        .first()
    )
    next_number = (last_round.round_number + 1) if last_round else 1
    return ReadingRound.objects.create(
        user=user,
        round_number=next_number,
        started_at=timezone.localdate(),
        is_active=True,
        chapters_completed=0,
        total_chapters=TOTAL_BIBLE_CHAPTERS,
    )


def sync_round_chapter_count(reading_round: ReadingRound) -> int:
    """Recalculate and persist total read chapters for ``reading_round``."""
    total = sum(
        len(rec.chapters_read)
        for rec in ReadingProgress.objects.filter(reading_round=reading_round)
    )
    if reading_round.chapters_completed != total:
        reading_round.chapters_completed = total
        reading_round.save(update_fields=['chapters_completed', 'updated_at'])
    return total


def get_progress_map(
    user,
    reading_round: ReadingRound | None = None,
) -> dict[str, list[int]]:
    """Return ``{book_id: [chapter_numbers]}`` for the active/given round."""
    target_round = reading_round or get_or_create_active_round(user)
    records = ReadingProgress.objects.filter(
        user=user,
        reading_round=target_round,
    )
    return {
        rec.book_id: sorted(rec.chapters_read)
        for rec in records
        if rec.chapters_read
    }


def merge_chapters_read(user, book_id: str, chapters: list[int]) -> None:
    """Merge newly read chapters into the user's active reading round."""
    if book_id not in BIBLE_BOOK_CHAPTERS or not chapters:
        return
    clean_new = normalize_chapters(chapters, book_id)
    active_round = get_or_create_active_round(user)
    book = ensure_bible_book(book_id)
    record, _ = ReadingProgress.objects.get_or_create(
        user=user,
        reading_round=active_round,
        book=book,
        defaults={'chapters_read': []},
    )
    merged = sorted(set(record.chapters_read) | set(clean_new))
    record.chapters_read = merged
    record.save(update_fields=['chapters_read', 'updated_at'])
    sync_round_chapter_count(active_round)


def set_book_chapters_read(
    user,
    book_id: str,
    chapters: list[int],
) -> list[int]:
    """Replace the list of read chapters for a book in the active round."""
    clean = normalize_chapters(chapters, book_id)
    active_round = get_or_create_active_round(user)
    book = ensure_bible_book(book_id)
    if not clean:
        ReadingProgress.objects.filter(
            user=user,
            reading_round=active_round,
            book=book,
        ).delete()
        sync_round_chapter_count(active_round)
        return []

    record, _ = ReadingProgress.objects.update_or_create(
        user=user,
        reading_round=active_round,
        book=book,
        defaults={'chapters_read': clean},
    )
    sync_round_chapter_count(active_round)
    return record.chapters_read


def toggle_chapter_read(user, book_id: str, chapter: int) -> list[int]:
    """Toggle a single chapter's read state in the active round."""
    normalize_chapters([chapter], book_id)
    active_round = get_or_create_active_round(user)
    record = ReadingProgress.objects.filter(
        user=user,
        reading_round=active_round,
        book_id=book_id,
    ).first()
    existing = set(record.chapters_read) if record else set()
    if chapter in existing:
        existing.remove(chapter)
    else:
        existing.add(chapter)
    return set_book_chapters_read(user, book_id, sorted(existing))


@transaction.atomic
def complete_round_and_start_next(
    user,
    notes: str = '',
    force: bool = False,
) -> tuple[ReadingRound, ReadingRound]:
    """Archive the active round and immediately open the next round.

    Raises ``ValueError`` if not all chapters are read and ``force`` is False.
    Returns ``(completed_round, new_active_round)``.
    """
    active_round = get_or_create_active_round(user)
    completed_count = sync_round_chapter_count(active_round)
    target_total = active_round.total_chapters or TOTAL_BIBLE_CHAPTERS

    if not force and completed_count < target_total:
        remaining = target_total - completed_count
        raise ValueError(
            f'{remaining} chapter(s) remain in Round '
            f'{active_round.round_number}. Finish reading or confirm an '
            'early reset to start the next round.'
        )

    today = timezone.localdate()
    active_round.is_active = False
    active_round.completed_at = today
    active_round.chapters_completed = completed_count
    if notes.strip():
        active_round.notes = notes.strip()
    active_round.save(
        update_fields=[
            'is_active',
            'completed_at',
            'chapters_completed',
            'notes',
            'updated_at',
        ]
    )

    next_round = ReadingRound.objects.create(
        user=user,
        round_number=active_round.round_number + 1,
        started_at=today,
        is_active=True,
        chapters_completed=0,
        total_chapters=TOTAL_BIBLE_CHAPTERS,
    )
    return active_round, next_round


def link_study_to_timetable(
    study: StudySession,
    timetable_entry: TimetableEntry | None,
) -> None:
    """Mark the linked timetable slot completed and store the reference."""
    if timetable_entry is None:
        return
    timetable_entry.completed = True
    timetable_entry.linked_study = study
    timetable_entry.save(
        update_fields=['completed', 'linked_study', 'updated_at']
    )


def unlink_study_from_timetable(study: StudySession) -> None:
    """Revert any timetable entries pointing to a deleted study session."""
    TimetableEntry.objects.filter(
        user=study.user,
        linked_study=study,
    ).update(completed=False, linked_study=None)


@transaction.atomic
def ensure_seize_the_day_defaults(user) -> SeizeTheDaySettings:
    """Initialize default Seize the Day routine, timetable, and rules once."""
    settings_obj, _ = SeizeTheDaySettings.objects.get_or_create(
        user=user,
        defaults={
            'tracker_title': DEFAULT_TRACKER_TITLE,
            'subtitle': DEFAULT_SUBTITLE,
            'daily_goal': DEFAULT_DAILY_GOAL,
            'tracker_start_date': DEFAULT_TRACKER_START,
            'tracker_end_date': DEFAULT_TRACKER_END,
        },
    )

    if not MorningRoutineItem.objects.filter(user=user).exists():
        MorningRoutineItem.objects.bulk_create(
            [
                MorningRoutineItem(user=user, **item)
                for item in DEFAULT_MORNING_ROUTINE
            ]
        )

    existing_days = set(
        WeeklyStudySlot.objects.filter(user=user).values_list(
            'day_of_week',
            flat=True,
        )
    )
    missing_slots = [
        WeeklyStudySlot(user=user, **slot)
        for slot in DEFAULT_WEEKLY_SLOTS
        if slot['day_of_week'] not in existing_days
    ]
    if missing_slots:
        WeeklyStudySlot.objects.bulk_create(missing_slots)

    if not RoutineRule.objects.filter(user=user).exists():
        RoutineRule.objects.bulk_create(
            [RoutineRule(user=user, **rule) for rule in DEFAULT_ROUTINE_RULES]
        )

    return settings_obj


def toggle_daily_study_check(user, target_date) -> DailyStudyCheck:
    """Toggle completion status for a single Study Tracker calendar date."""
    record, created = DailyStudyCheck.objects.get_or_create(
        user=user,
        date=target_date,
        defaults={'completed': True},
    )
    if not created:
        record.completed = not record.completed
        record.save(update_fields=['completed', 'updated_at'])
    return record
