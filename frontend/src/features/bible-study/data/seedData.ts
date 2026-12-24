import {
  ReadingProgressMap,
  StudyQuestion,
  StudySession,
  StudyTopic,
  TimetableEntry,
} from '../types';

function formatOffsetDate(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getTodayISO(): string {
  return formatOffsetDate(0);
}

export const INITIAL_TIMETABLE: TimetableEntry[] = [
  {
    id: 'tt-today',
    scheduledDate: formatOffsetDate(0),
    passage: 'Psalms 23–25',
    bookId: 'psalms',
    chaptersPlanned: [23, 24, 25],
    topicTitle: 'Shepherd Care & Seeking Jehovah’s Guidance',
    prepNotes: 'Focus on the contrast between David’s quiet trust in ch. 23 and his urgent plea for direction in ch. 25.',
    prepQuestions: [
      {
        id: 'pq-1',
        question: 'What specific actions does the Shepherd take in Psalm 23 when the sheep are in a dark valley?',
        resolved: false,
      },
      {
        id: 'pq-2',
        question: 'In Psalm 24:3–4, what moral qualities are required to ascend Jehovah’s mountain?',
        resolved: false,
      },
      {
        id: 'pq-3',
        question: 'How does David balance asking for forgiveness with confidence in Psalm 25:6–11?',
        resolved: false,
      },
    ],
    completed: false,
  },
  {
    id: 'tt-plus-1',
    scheduledDate: formatOffsetDate(1),
    passage: 'Psalms 26–28',
    bookId: 'psalms',
    chaptersPlanned: [26, 27, 28],
    topicTitle: 'Courage & Waiting on Jehovah',
    prepNotes: 'Look closely at Psalm 27:10 and 27:14 — memorize a key phrase for travel reflection.',
    prepQuestions: [
      {
        id: 'pq-4',
        question: 'What did David desire most in Psalm 27:4, and why was that his focus during crisis?',
        resolved: false,
      },
      {
        id: 'pq-5',
        question: 'How does Psalm 26 define integrity in daily association?',
        resolved: false,
      },
    ],
    completed: false,
  },
  {
    id: 'tt-plus-2',
    scheduledDate: formatOffsetDate(2),
    passage: 'Matthew 6–7',
    bookId: 'matthew',
    chaptersPlanned: [6, 7],
    topicTitle: 'Sermon on the Mount: Trust & Discernment',
    prepNotes: 'Prepare questions ahead of time about anxiety over material needs and the two roads.',
    prepQuestions: [
      {
        id: 'pq-6',
        question: 'Why does Jesus connect a simple eye (Matt 6:22) with freedom from anxiety in verses 25–34?',
        resolved: false,
      },
      {
        id: 'pq-7',
        question: 'What is the difference between judging hypocritically (7:1–5) and recognizing fruits (7:15–20)?',
        resolved: false,
      },
    ],
    completed: false,
  },
  {
    id: 'tt-plus-4',
    scheduledDate: formatOffsetDate(4),
    passage: 'Matthew 8–9',
    bookId: 'matthew',
    chaptersPlanned: [8, 9],
    topicTitle: 'Authority & Compassion of the King',
    prepNotes: 'Notice who Jesus heals and how outsiders respond compared to religious leaders.',
    prepQuestions: [],
    completed: false,
  },
  {
    id: 'tt-minus-1',
    scheduledDate: formatOffsetDate(-1),
    passage: 'Psalms 19–22',
    bookId: 'psalms',
    chaptersPlanned: [19, 20, 21, 22],
    topicTitle: 'Creation, Law, and the Suffering King',
    prepNotes: 'Compare Psalm 19’s two testimonies (creation and law) with Psalm 22’s messianic prophecy.',
    prepQuestions: [
      {
        id: 'pq-prev-1',
        question: 'How do verses 1–6 and 7–11 of Psalm 19 complement one another?',
        resolved: true,
      },
    ],
    completed: true,
    linkedStudyId: 'study-1',
  },
];

export const INITIAL_STUDIES: StudySession[] = [
  {
    id: 'study-1',
    date: formatOffsetDate(-1),
    passage: 'Psalms 19–22',
    bookId: 'psalms',
    chaptersCovered: [19, 20, 21, 22],
    durationMinutes: 35,
    timetableId: 'tt-minus-1',
    reflections: {
      aboutJehovah:
        'Jehovah communicates both universally through creation (Ps 19:1–4) and personally through His flawless Word (19:7–11). He is deeply attentive to prayers in times of distress (22:24) and does not despise the suffering of afflicted ones.',
      bibleMessage:
        'Psalm 22 vividly foreshadows the Messiah’s sacrificial death centuries before it occurred, linking David’s royal line directly to the ransom and the global gathering of all nations to worship Jehovah (Ps 22:27–28).',
      personalApplication:
        'Like David in Psalm 19:12–14, I should pray not only about obvious mistakes, but also about hidden blind spots and presumptuous attitudes so that my thoughts and speech remain acceptable to Jehovah.',
      helpingOthers:
        'When someone feels overwhelmed or unheard, Psalm 22:24 is a powerful reassurance to share: Jehovah has not hidden His face from the afflicted one; He hears when they cry for help.',
    },
    preStudyResponses: [
      {
        id: 'pq-prev-1',
        question: 'How do verses 1–6 and 7–11 of Psalm 19 complement one another?',
        answer:
          'Creation silently proclaims God’s glory and power everywhere, while Jehovah’s written law reveals His moral standards, wisdom, and gives practical spiritual refreshment.',
      },
    ],
    notes: 'Read while commuting. Cross-referenced John 19:24 and Hebrews 2:12 with Psalm 22.',
    createdAt: new Date(Date.now() - 86400000).toISOString(),
    updatedAt: new Date(Date.now() - 86400000).toISOString(),
  },
  {
    id: 'study-2',
    date: formatOffsetDate(-3),
    passage: 'Ruth 1–4',
    bookId: 'ruth',
    chaptersCovered: [1, 2, 3, 4],
    durationMinutes: 40,
    reflections: {
      aboutJehovah:
        'Jehovah rewards loyal love even in dark, chaotic times (the period of the Judges). He takes notice of humble individuals like Naomi and Ruth, extending protection under His wings (Ruth 2:12).',
      bibleMessage:
        'Preserves the genealogy from Judah through Boaz and Ruth to King David (4:18–22), showing that non-Israelites with faith were welcomed into the lineage leading to the Messiah.',
      personalApplication:
        'Follow Ruth’s diligence and humility rather than waiting for ideal circumstances, and imitate Boaz’s generosity in going beyond the bare minimum of the Law.',
      helpingOthers:
        'Use Naomi’s restoration to encourage older ones or those grieving loss—Jehovah can still bring meaningful joy and spiritual family through loyal companions.',
    },
    preStudyResponses: [],
    notes: 'Completed entire book in one sitting. Boaz’s respectful speech to his workers in 2:4 stands out.',
    createdAt: new Date(Date.now() - 3 * 86400000).toISOString(),
    updatedAt: new Date(Date.now() - 3 * 86400000).toISOString(),
  },
  {
    id: 'study-3',
    date: formatOffsetDate(-7),
    passage: 'James 1–2',
    bookId: 'james',
    chaptersCovered: [1, 2],
    durationMinutes: 30,
    reflections: {
      aboutJehovah:
        'Jehovah gives wisdom generously and without reproaching us when we ask in faith (Jas 1:5). He never tests anyone with evil, and every good gift originates with Him as the unchanging Father of celestial lights (1:13, 17).',
      bibleMessage:
        'Demonstrates that genuine faith in Christ is never passive—true worship aligns speech, impartiality, and compassionate action with God’s royal law of love (2:8, 17).',
      personalApplication:
        'Slow down before reacting in frustration; test my speech and check whether I treat people differently based on status or appearance.',
      helpingOthers:
        'Share James 1:5 with someone facing a difficult decision so they know they can pray specifically for wisdom without feeling judged for lacking it.',
    },
    preStudyResponses: [],
    notes: 'Mirror illustration in 1:23–25 is helpful when reviewing personal study habits.',
    createdAt: new Date(Date.now() - 7 * 86400000).toISOString(),
    updatedAt: new Date(Date.now() - 7 * 86400000).toISOString(),
  },
];

export const INITIAL_QUESTIONS: StudyQuestion[] = [
  {
    id: 'q-1',
    question: 'Why did Psalm 22:16 say "like a lion they are at my hands and feet" vs "pierced" in different translations?',
    reference: 'Psalm 22:16',
    bookId: 'psalms',
    topic: 'Textual Criticism & Prophecy',
    status: 'open',
    answerNotes: '',
    sourceNotes: '',
    createdAt: new Date(Date.now() - 43200000).toISOString(),
  },
  {
    id: 'q-2',
    question: 'How does the kinsman-redeemer law in Deuteronomy 25:5–10 relate to Boaz redeeming Elimelech’s land in Ruth 4?',
    reference: 'Ruth 4:5–10',
    bookId: 'ruth',
    topic: 'Mosaic Law',
    status: 'researching',
    answerNotes: 'Preliminary note: levirate marriage and land redemption (Lev 25:25) appear combined in Naomi’s case so the family inheritance stays intact.',
    sourceNotes: 'Check Insight / Study Notes on Leviticus 25 and Ruth 4.',
    createdAt: new Date(Date.now() - 2 * 86400000).toISOString(),
  },
  {
    id: 'q-3',
    question: 'What did Jesus mean by "poor in spirit" / "conscious of their spiritual need" in Matthew 5:3?',
    reference: 'Matthew 5:3',
    bookId: 'matthew',
    topic: 'Sermon on the Mount',
    status: 'answered',
    answerNotes:
      'The Greek word ptokhos describes someone who is utterly destitute and knows they cannot survive without help—here applied spiritually to recognizing total dependence on God rather than self-sufficiency.',
    sourceNotes: 'Matthew 5:3 study notes; compare Luke 6:20 and Isaiah 66:2.',
    createdAt: new Date(Date.now() - 5 * 86400000).toISOString(),
    answeredAt: new Date(Date.now() - 4 * 86400000).toISOString(),
  },
  {
    id: 'q-4',
    question: 'Why does James call love "the royal law" in James 2:8?',
    reference: 'James 2:8',
    bookId: 'james',
    topic: 'Christian Conduct',
    status: 'answered',
    answerNotes:
      'Leviticus 19:18 ("love your neighbor as yourself") sits at the summit of interpersonal commands—it governs how all other laws about honesty, fairness, and mercy are fulfilled, and reflects the King of God’s Kingdom.',
    sourceNotes: 'James 2:8; Matthew 22:39–40; Romans 13:8–10.',
    createdAt: new Date(Date.now() - 8 * 86400000).toISOString(),
    answeredAt: new Date(Date.now() - 7 * 86400000).toISOString(),
  },
];

export const INITIAL_TOPICS: StudyTopic[] = [
  {
    id: 'topic-1',
    title: 'The Fine Shepherd Motif Across Scripture',
    category: 'Character of Jehovah & Christ',
    keyScriptures: 'Psalm 23; Ezekiel 34:11–16; John 10:11–16; 1 Peter 5:2–4',
    status: 'active',
    summary: 'Tracing how Jehovah personally shepherds Israel and delegates tender care through the Messianic King.',
    reasoning:
      '1. In Psalm 23, Jehovah is depicted not as a distant monarch driving sheep from behind, but as a shepherd walking ahead, providing calm resting places and guiding through dark valleys.\n\n2. Ezekiel 34 contrasts selfish human rulers who fed themselves with Jehovah’s promise: "I myself will search for my sheep and care for them" (Ezek 34:11). He gathers the scattered, binds up the injured, and strengthens the weak.\n\n3. In John 10, Jesus fulfills this prophetic pattern as the Fine Shepherd who knows his sheep by name and willingly surrenders his life for them—mirroring Jehovah’s own tenderness.',
    guidingQuestions: [
      'How does Ezekiel 34 prepare readers to recognize Jesus in John 10?',
      'What practical standard does 1 Peter 5 set for spiritual shepherds today?',
    ],
    createdAt: new Date(Date.now() - 2 * 86400000).toISOString(),
    updatedAt: new Date(Date.now() - 43200000).toISOString(),
  },
  {
    id: 'topic-2',
    title: 'Loyal Love (Chesed) in Times of Uncertainty',
    category: 'Christian Qualities',
    keyScriptures: 'Ruth 1:16–17; Ruth 2:12; Psalm 25:6–10; Micah 6:8',
    status: 'archived',
    summary: 'Why loyal love goes beyond obligation and reflects Jehovah’s covenant faithfulness.',
    reasoning:
      'Chesed is love motivated by commitment, loyalty, and attachment—not fleeting emotion. In Ruth, both Ruth (clinging to Naomi with no guarantee of security) and Boaz (protecting Ruth’s dignity and fulfilling the kinsman obligation) illustrate how human chesed mirrors Jehovah’s own loyal love.\n\nKey takeaway: Loyal love shows itself most clearly when fulfilling a promise costs us convenience, resources, or personal comfort.',
    guidingQuestions: [
      'Where did Ruth display loyal love when she could have walked away?',
      'How does Boaz connect Ruth’s actions to seeking refuge under Jehovah’s wings?',
    ],
    createdAt: new Date(Date.now() - 9 * 86400000).toISOString(),
    updatedAt: new Date(Date.now() - 4 * 86400000).toISOString(),
  },
  {
    id: 'topic-3',
    title: 'Seeking the Kingdom First vs. Material Anxiety',
    category: 'Sermon on the Mount',
    keyScriptures: 'Matthew 6:19–34; Luke 12:22–31; 1 Timothy 6:6–10',
    status: 'planned',
    summary: 'Deep dive ahead of Matthew 6 reading on keeping a focused eye and trusting Jehovah’s daily provision.',
    reasoning:
      'Prepare an outline comparing the anxious focus of the nations (Matt 6:32) with a child’s trust in a heavenly Father who already knows what is needed before we ask.',
    guidingQuestions: [
      'What does "keep your eye simple / focused" mean in the context of light and darkness?',
      'Why does Jesus highlight birds and wildflowers—what specific lesson does each teach?',
    ],
    createdAt: new Date(Date.now() - 86400000).toISOString(),
    updatedAt: new Date(Date.now() - 86400000).toISOString(),
  },
];

export const INITIAL_PROGRESS: ReadingProgressMap = {
  genesis: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
  ruth: [1, 2, 3, 4],
  psalms: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22],
  matthew: [1, 2, 3, 4, 5],
  james: [1, 2, 3, 4, 5],
};
