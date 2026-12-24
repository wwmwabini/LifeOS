"""Default schedule data for the Seize the Day morning routine & tracker."""

from datetime import date

DEFAULT_TRACKER_TITLE = 'Seize the Day'
DEFAULT_SUBTITLE = 'Personal Morning Routine & Study Schedule'
DEFAULT_DAILY_GOAL = (
    'Complete scheduled Bible study session '
    '(4:40–5:40 AM Mon–Sat • 7:15–7:45 AM Sun)'
)
DEFAULT_TRACKER_START = date(2026, 12, 6)
DEFAULT_TRACKER_END = date(2027, 12, 31)

DEFAULT_MORNING_ROUTINE: tuple[dict, ...] = (
    {
        'time_range': '4:30–4:40 AM',
        'title': 'Wake up, freshen up and prayer',
        'details': (
            'Turn on bright overhead lights immediately • '
            'Drink a full glass of water • '
            'Splash cold water on your face • '
            'Do 2–3 minutes of fast movement • Make bed • Pray'
        ),
        'is_highlighted': False,
        'order': 0,
    },
    {
        'time_range': '4:40–5:40 AM',
        'title': 'Bible study (as allocated below)',
        'details': '',
        'is_highlighted': True,
        'order': 1,
    },
    {
        'time_range': '5:40–6:00 AM',
        'title': 'Wash utensils',
        'details': '',
        'is_highlighted': False,
        'order': 2,
    },
    {
        'time_range': '6:00–6:05 AM',
        'title': 'Prep shoes',
        'details': '',
        'is_highlighted': False,
        'order': 3,
    },
    {
        'time_range': '6:05–6:25 AM',
        'title': 'Shower',
        'details': '',
        'is_highlighted': False,
        'order': 4,
    },
    {
        'time_range': '6:25–6:35 AM',
        'title': 'Dress and prepare for work',
        'details': '',
        'is_highlighted': False,
        'order': 5,
    },
    {
        'time_range': '6:35–6:40 AM',
        'title': 'Final preparations and leave for work',
        'details': '',
        'is_highlighted': False,
        'order': 6,
    },
)

DEFAULT_WEEKLY_SLOTS: tuple[dict, ...] = (
    {
        'day_of_week': 0,
        'time_range': '4:40–5:40 AM',
        'short_label': 'Chapter',
        'activity': 'Personal Bible study – chapter by chapter',
        'current_material': '',
        'notes': '',
        'is_accent': False,
    },
    {
        'day_of_week': 1,
        'time_range': '4:40–5:40 AM',
        'short_label': 'Publications',
        'activity': 'Bible-based publications',
        'current_material': '',
        'notes': '',
        'is_accent': False,
    },
    {
        'day_of_week': 2,
        'time_range': '4:40–5:40 AM',
        'short_label': 'Midweek',
        'activity': 'Midweek meeting preparation',
        'current_material': '',
        'notes': '',
        'is_accent': False,
    },
    {
        'day_of_week': 3,
        'time_range': '4:40–5:40 AM',
        'short_label': 'Research',
        'activity': 'Personal Bible study - research based work/study topic',
        'current_material': '',
        'notes': '',
        'is_accent': False,
    },
    {
        'day_of_week': 4,
        'time_range': '4:40–5:40 AM',
        'short_label': 'Enjoy Life',
        'activity': 'Enjoy Life Forever',
        'current_material': 'Enjoy Life Forever',
        'notes': '',
        'is_accent': False,
    },
    {
        'day_of_week': 5,
        'time_range': '4:40–5:40 AM',
        'short_label': 'Sun Prep',
        'activity': 'Sunday meeting preparation',
        'current_material': '',
        'notes': '',
        'is_accent': False,
    },
    {
        'day_of_week': 6,
        'time_range': '7:15–7:45 AM',
        'short_label': 'Week Prep',
        'activity': 'Personal Bible study and Prep for next week',
        'current_material': '',
        'notes': '',
        'is_accent': True,
    },
)

DEFAULT_ROUTINE_RULES: tuple[dict, ...] = (
    {
        'title': 'Get out of bed',
        'description': (
            "No study while on the bed, just as you can't write code "
            'while on bed.'
        ),
        'order': 0,
    },
    {
        'title': 'Block out apps by default until 5:40am',
        'description': 'Create a routine to block out apps till 5:40am',
        'order': 1,
    },
    {
        'title': 'Start with Examining the scriptures',
        'description': 'Always start with Examining the Scriptures section',
        'order': 2,
    },
    {
        'title': 'At the end of each lesson, answer the following questions',
        'description': '',
        'order': 3,
    },
    {
        'title': 'Always have material to work on 1 week in advance',
        'description': (
            'especially for the days of Bible Based publication and '
            'research based work'
        ),
        'order': 4,
    },
)
