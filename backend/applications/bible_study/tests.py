"""Tests for the Berean Study Log API endpoints."""

from datetime import date, timedelta

from django.core.management import call_command
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from core.accounts.models import User

from .constants import BIBLE_BOOKS, TOTAL_BIBLE_CHAPTERS
from .models import (
    BibleBook,
    ReadingProgress,
    ReadingRound,
    StudyQuestion,
    TimetableEntry,
)
from .services import set_book_chapters_read


class BibleStudyAPITests(APITestCase):
    """Verify Bible seeding, rounds, CRUD, side effects, and isolation."""

    def setUp(self) -> None:
        self.user = User.objects.create_user(
            email='alice@example.com',
            password='StrongPassword!123',
            name='Alice',
        )
        self.other_user = User.objects.create_user(
            email='bob@example.com',
            password='StrongPassword!123',
            name='Bob',
        )
        self.client.force_authenticate(user=self.user)

    def test_seed_bible_command_is_idempotent(self) -> None:
        call_command('seed_bible')
        call_command('seed_bible')
        self.assertEqual(BibleBook.objects.count(), 66)
        total = sum(BibleBook.objects.values_list('chapters', flat=True))
        self.assertEqual(total, TOTAL_BIBLE_CHAPTERS)

    def test_dashboard_returns_books_and_initial_round(self) -> None:
        res = self.client.get(reverse('bible_study:dashboard'))
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res.data['books']), 66)
        self.assertEqual(res.data['active_round']['round_number'], 1)
        self.assertTrue(res.data['active_round']['is_active'])
        self.assertEqual(len(res.data['rounds']), 1)

    def test_dashboard_requires_authentication(self) -> None:
        self.client.force_authenticate(user=None)
        res = self.client.get(reverse('bible_study:dashboard'))
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_create_study_marks_timetable_and_updates_progress(self) -> None:
        tt = TimetableEntry.objects.create(
            user=self.user,
            scheduled_date=date.today(),
            passage='Psalms 23-24',
            book_id='psalms',
            chapters_planned=[23, 24],
            topic_title='Shepherd Care',
        )
        res = self.client.post(
            reverse('bible_study:study-session-list'),
            {
                'date': date.today().isoformat(),
                'passage': 'Psalms 23-24',
                'book_id': 'psalms',
                'chapters_covered': [23, 24],
                'duration_minutes': 30,
                'timetable_id': str(tt.id),
                'about_jehovah': 'Jehovah cares like a loving shepherd.',
                'bible_message': 'Points to the Messianic Shepherd.',
                'personal_application': 'Trust Jehovah daily.',
                'helping_others': 'Share Psalm 23 with someone anxious.',
                'pre_study_responses': [],
                'notes': 'Great morning study.',
            },
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        tt.refresh_from_db()
        self.assertTrue(tt.completed)
        self.assertEqual(str(tt.linked_study_id), res.data['id'])

        progress = ReadingProgress.objects.get(
            user=self.user,
            book_id='psalms',
        )
        self.assertEqual(progress.chapters_read, [23, 24])
        self.assertEqual(progress.reading_round.chapters_completed, 2)

        del_res = self.client.delete(
            reverse('bible_study:study-session-detail', args=[res.data['id']])
        )
        self.assertEqual(del_res.status_code, status.HTTP_204_NO_CONTENT)
        tt.refresh_from_db()
        self.assertFalse(tt.completed)
        self.assertIsNone(tt.linked_study_id)

    def test_complete_round_archives_history_and_resets_progress(self) -> None:
        complete_url = reverse('bible_study:rounds-complete-and-reset')

        # Attempting to complete an unfinished round without force fails
        set_book_chapters_read(self.user, 'ruth', [1, 2, 3, 4])
        blocked = self.client.post(complete_url, {}, format='json')
        self.assertEqual(blocked.status_code, status.HTTP_400_BAD_REQUEST)

        # Complete every single chapter of all 66 books for Round 1
        for book in BIBLE_BOOKS:
            set_book_chapters_read(
                self.user,
                book['id'],
                list(range(1, book['chapters'] + 1)),
            )

        res = self.client.post(
            complete_url,
            {'notes': 'Finished Round 1 with deep gratitude!'},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['completed_round']['round_number'], 1)
        self.assertFalse(res.data['completed_round']['is_active'])
        self.assertEqual(
            res.data['completed_round']['chapters_completed'],
            TOTAL_BIBLE_CHAPTERS,
        )
        self.assertEqual(
            res.data['completed_round']['notes'],
            'Finished Round 1 with deep gratitude!',
        )
        self.assertEqual(res.data['active_round']['round_number'], 2)
        self.assertTrue(res.data['active_round']['is_active'])
        self.assertEqual(res.data['active_round']['chapters_completed'], 0)
        self.assertEqual(res.data['progress'], {})

        # Round 1's chapter records remain safely archived
        round_1 = ReadingRound.objects.get(user=self.user, round_number=1)
        self.assertEqual(
            ReadingProgress.objects.filter(reading_round=round_1).count(),
            66,
        )

    def test_force_reset_round_and_update_dates(self) -> None:
        set_book_chapters_read(self.user, 'genesis', [1, 2, 3])
        res = self.client.post(
            reverse('bible_study:rounds-complete-and-reset'),
            {'force': True, 'notes': 'Restarting fresh'},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['active_round']['round_number'], 2)
        self.assertEqual(res.data['completed_round']['chapters_completed'], 3)

        new_start = (date.today() - timedelta(days=10)).isoformat()
        patch_res = self.client.patch(
            reverse(
                'bible_study:rounds-detail',
                args=[res.data['active_round']['id']],
            ),
            {'started_at': new_start, 'notes': 'Morning reading plan'},
            format='json',
        )
        self.assertEqual(patch_res.status_code, status.HTTP_200_OK)
        self.assertEqual(patch_res.data['started_at'], new_start)
        self.assertEqual(patch_res.data['duration_days'], 11)

    def test_timetable_prep_questions_add_and_remove(self) -> None:
        tt = TimetableEntry.objects.create(
            user=self.user,
            scheduled_date=date.today(),
            passage='Matthew 5',
            book_id='matthew',
        )
        add_url = reverse(
            'bible_study:timetable-entry-add-prep-question',
            args=[tt.id],
        )
        add_res = self.client.post(
            add_url,
            {'question': 'What does Matthew 5:3 teach?'},
            format='json',
        )
        self.assertEqual(add_res.status_code, status.HTTP_201_CREATED)
        pq_id = add_res.data['id']

        rm_url = reverse(
            'bible_study:timetable-entry-remove-prep-question',
            args=[tt.id, pq_id],
        )
        rm_res = self.client.delete(rm_url)
        self.assertEqual(rm_res.status_code, status.HTTP_204_NO_CONTENT)
        self.assertEqual(tt.prep_questions.count(), 0)

    def test_question_status_sets_and_clears_answered_at(self) -> None:
        create_res = self.client.post(
            reverse('bible_study:study-question-list'),
            {
                'question': 'Why is love called the royal law?',
                'reference': 'James 2:8',
                'book_id': 'james',
                'topic': 'Christian Conduct',
            },
            format='json',
        )
        self.assertEqual(create_res.status_code, status.HTTP_201_CREATED)
        self.assertIsNone(create_res.data['answered_at'])

        detail_url = reverse(
            'bible_study:study-question-detail',
            args=[create_res.data['id']],
        )
        patch_res = self.client.patch(
            detail_url,
            {'status': StudyQuestion.Status.ANSWERED},
            format='json',
        )
        self.assertEqual(patch_res.status_code, status.HTTP_200_OK)
        self.assertIsNotNone(patch_res.data['answered_at'])

        reopen_res = self.client.patch(
            detail_url,
            {'status': StudyQuestion.Status.OPEN},
            format='json',
        )
        self.assertIsNone(reopen_res.data['answered_at'])

    def test_progress_toggle_and_replace(self) -> None:
        toggle_url = reverse('bible_study:progress-toggle', args=['ruth'])
        res1 = self.client.post(toggle_url, {'chapter': 1}, format='json')
        self.assertEqual(res1.status_code, status.HTTP_200_OK)
        self.assertEqual(res1.data['chapters'], [1])
        self.assertEqual(res1.data['chapters_completed'], 1)

        res2 = self.client.post(toggle_url, {'chapter': 1}, format='json')
        self.assertEqual(res2.data['chapters'], [])
        self.assertEqual(res2.data['chapters_completed'], 0)

        book_url = reverse('bible_study:progress-book', args=['ruth'])
        res3 = self.client.put(
            book_url,
            {'chapters': [1, 2, 3, 4]},
            format='json',
        )
        self.assertEqual(res3.data['chapters'], [1, 2, 3, 4])
        self.assertEqual(res3.data['chapters_completed'], 4)

        bad_res = self.client.put(
            book_url,
            {'chapters': [99]},
            format='json',
        )
        self.assertEqual(bad_res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_user_cannot_access_other_users_records(self) -> None:
        other_tt = TimetableEntry.objects.create(
            user=self.other_user,
            scheduled_date=date.today(),
            passage='Genesis 1',
            book_id='genesis',
        )
        res = self.client.get(
            reverse('bible_study:timetable-entry-detail', args=[other_tt.id])
        )
        self.assertEqual(res.status_code, status.HTTP_404_NOT_FOUND)

    def test_export_includes_books_and_rounds(self) -> None:
        export_res = self.client.get(reverse('bible_study:export-snapshot'))
        self.assertEqual(export_res.status_code, status.HTTP_200_OK)
        self.assertEqual(export_res.data['schema_version'], 3)
        self.assertEqual(len(export_res.data['books']), 66)
        self.assertIn('active_round', export_res.data)
        self.assertIn('rounds', export_res.data)

    def test_seize_the_day_auto_seeds_and_allows_edits(self) -> None:
        overview_url = reverse('bible_study:seize-the-day')
        res = self.client.get(overview_url)
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(
            res.data['settings']['tracker_title'],
            'Seize the Day',
        )
        self.assertEqual(len(res.data['morning_routine']), 7)
        self.assertEqual(len(res.data['weekly_slots']), 7)
        self.assertEqual(len(res.data['rules']), 5)

        # Update Monday's current book/material
        monday = res.data['weekly_slots'][0]
        slot_url = reverse(
            'bible_study:weekly-slot-detail',
            args=[monday['id']],
        )
        patch_slot = self.client.patch(
            slot_url,
            {'current_material': 'Psalms 23-25'},
            format='json',
        )
        self.assertEqual(patch_slot.status_code, status.HTTP_200_OK)
        self.assertEqual(patch_slot.data['current_material'], 'Psalms 23-25')

        # Update tracker date range & reject inverted range
        settings_url = reverse('bible_study:seize-the-day-settings')
        bad_dates = self.client.patch(
            settings_url,
            {
                'tracker_start_date': '2027-06-01',
                'tracker_end_date': '2027-01-01',
            },
            format='json',
        )
        self.assertEqual(bad_dates.status_code, status.HTTP_400_BAD_REQUEST)

        # Toggle daily check-off and add date override
        toggle_res = self.client.post(
            reverse('bible_study:seize-the-day-toggle'),
            {'date': '2026-12-24'},
            format='json',
        )
        self.assertEqual(toggle_res.status_code, status.HTTP_200_OK)
        self.assertTrue(toggle_res.data['completed'])

        override_res = self.client.patch(
            reverse(
                'bible_study:seize-the-day-check-detail',
                args=['2026-12-24'],
            ),
            {'activity_override': 'Isaiah 40', 'notes': 'Deep study'},
            format='json',
        )
        self.assertEqual(override_res.status_code, status.HTTP_200_OK)
        self.assertEqual(override_res.data['activity_override'], 'Isaiah 40')

        # Add and delete a custom rule
        rule_res = self.client.post(
            reverse('bible_study:routine-rule-list'),
            {'title': 'Read with a pen', 'description': 'Annotate verses'},
            format='json',
        )
        self.assertEqual(rule_res.status_code, status.HTTP_201_CREATED)
        del_rule = self.client.delete(
            reverse(
                'bible_study:routine-rule-detail',
                args=[rule_res.data['id']],
            )
        )
        self.assertEqual(del_rule.status_code, status.HTTP_204_NO_CONTENT)

        # Isolation check: other user gets their own separate defaults
        self.client.force_authenticate(user=self.other_user)
        other_res = self.client.get(overview_url)
        self.assertEqual(
            other_res.data['weekly_slots'][0]['current_material'],
            '',
        )
        self.assertEqual(len(other_res.data['checks']), 0)
