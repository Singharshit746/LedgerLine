import type { PipelineResult, SampleMeeting } from '../types.ts'
import { normalizeTranscript } from './samples.ts'

interface EdgePreset extends SampleMeeting {
  hint: string
}

const RELATIVE_TRANSCRIPT = `RELATIVE DATES — Atlas billing standup
Tue 10 Mar 2026

NOAH REED: I will send the client recap by next Friday.

LEA CHO: Next Friday meaning not this week.

NOAH: Yes. Next Friday. I am not doing it this Friday.

LEA: Can you also post the slide deck tomorrow?

NOAH: Tomorrow morning, yes. I will put it in the shared folder.

LEA: We should maybe refresh the FAQ next month. I am not locking that.`

export const edgePresets: EdgePreset[] = [
  {
    id: 'relative-dated',
    title: 'Relative dates',
    hint: 'Meeting dated Tuesday 10 Mar 2026. “Next Friday” should resolve to 2026-03-20. Clear the date and Generate to see TBD.',
    meetingDate: '2026-03-10',
    participants: 'Noah Reed, Lea Cho',
    summary: 'Relative deadlines with a known meeting date.',
    transcript: RELATIVE_TRANSCRIPT,
  },
  {
    id: 'relative-undated',
    title: 'Missing date',
    hint: 'Same transcript with no meeting date. Relative phrases cannot become calendar days.',
    meetingDate: '',
    participants: 'Noah Reed, Lea Cho',
    summary: 'Relative deadlines without a meeting date.',
    transcript: RELATIVE_TRANSCRIPT,
  },
  {
    id: 'dual-owners',
    title: 'Dual owners',
    hint: 'Two people offer the same runbook. v1 often merges them. v2 flags the contest.',
    meetingDate: '2026-03-11',
    participants: 'Rina Das, Omar Felix, Priya Shah (lead)',
    summary: 'Contested ownership of one task.',
    transcript: `OWNERSHIP — weekend runbook
Wed 11 Mar 2026

RINA DAS: I will write the weekend runbook tonight.

OMAR FELIX: I can write the runbook. I already started a draft last night.

RINA: Okay we both want it.

PRIYA SHAH (lead): I need one name. You two figure it out. Do not both edit the same file.

OMAR: Then I can drop off if Rina wants it.

RINA: I did not say I want it alone. I offered.`,
  },
  {
    id: 'tentative',
    title: 'Tentative phrasing',
    hint: '“Maybe we should launch next Tuesday” is not an agreed decision.',
    meetingDate: '2026-03-09',
    participants: 'Kira Bell, Tom Hale',
    summary: 'Conditional launch talk versus a real commitment.',
    transcript: `LAUNCH TALK — weekly product
Mon 9 Mar 2026

KIRA BELL: Maybe we should launch next Tuesday if QA is green.

TOM HALE: I like Tuesday. Could be a good window.

KIRA: Let us not lock a date. I will know after the bug bash.

TOM: Fine. I will still block Tuesday on my calendar just in case.

KIRA: That is optional. The launch is not a decision today.`,
  },
]

const edgeOutputs: Record<string, { v1: PipelineResult; v2: PipelineResult }> = {
  'relative-dated': {
    v1: {
      decisions: [
        {
          statement: 'Noah will send the client recap next Friday.',
          status: 'confirmed',
          quote: 'I will send the client recap by next Friday.',
        },
        {
          statement: 'Refresh the FAQ next month.',
          status: 'confirmed',
          quote: 'We should maybe refresh the FAQ next month.',
        },
      ],
      action_items: [
        {
          task: 'Send the client recap.',
          owner: 'Noah Reed',
          deadline: '2026-03-20',
          deadline_resolution: 'relative',
          quote: 'I will send the client recap by next Friday.',
          assignment_status: 'confirmed',
        },
        {
          task: 'Post the slide deck in the shared folder.',
          owner: 'Noah Reed',
          deadline: '2026-03-11',
          deadline_resolution: 'relative',
          quote: 'Tomorrow morning, yes.',
          assignment_status: 'confirmed',
        },
        {
          task: 'Refresh the FAQ.',
          owner: 'Lea Cho',
          deadline: '2026-04-10',
          deadline_resolution: 'inferred',
          quote: 'We should maybe refresh the FAQ next month.',
          assignment_status: 'inferred',
        },
      ],
      ambiguous_items: [],
      grounding_audit: {
        applied: false,
        findings: [],
        notes: [
          'v1 resolves next Friday against the meeting date, then treats a maybe as confirmed work.',
        ],
      },
    },
    v2: {
      decisions: [
        {
          statement: 'Noah will send the client recap next Friday, not this Friday.',
          status: 'confirmed',
          quote: 'Yes. Next Friday. I am not doing it this Friday.',
        },
      ],
      action_items: [
        {
          task: 'Send the client recap.',
          owner: 'Noah Reed',
          deadline: '2026-03-20',
          deadline_resolution: 'relative',
          quote: 'I will send the client recap by next Friday.',
          assignment_status: 'confirmed',
        },
        {
          task: 'Post the slide deck in the shared folder.',
          owner: 'Noah Reed',
          deadline: '2026-03-11',
          deadline_resolution: 'relative',
          quote: 'Tomorrow morning, yes. I will put it in the shared folder.',
          assignment_status: 'confirmed',
        },
      ],
      ambiguous_items: [
        {
          description: 'FAQ refresh next month',
          quote: 'We should maybe refresh the FAQ next month. I am not locking that.',
          reason: 'Maybe plus an explicit non-decision. Not confirmed work.',
        },
      ],
      grounding_audit: {
        applied: true,
        findings: [
          {
            target: 'FAQ refresh as a confirmed decision',
            issue: 'Lea said maybe and I am not locking that.',
            action: 'flagged',
          },
          {
            target: 'FAQ owner Lea',
            issue: 'Lea did not accept the work. Owner was inferred from proximity.',
            action: 'removed',
          },
        ],
        notes: [
          'Meeting date 2026-03-10 (Tuesday): tomorrow = 2026-03-11, this Friday = 2026-03-13, next Friday = 2026-03-20.',
        ],
      },
    },
  },
  'relative-undated': {
    v1: {
      decisions: [
        {
          statement: 'Noah will send the client recap next Friday.',
          status: 'confirmed',
          quote: 'I will send the client recap by next Friday.',
        },
        {
          statement: 'Refresh the FAQ next month.',
          status: 'confirmed',
          quote: 'We should maybe refresh the FAQ next month.',
        },
      ],
      action_items: [
        {
          task: 'Send the client recap.',
          owner: 'Noah Reed',
          deadline: '2026-03-20',
          deadline_resolution: 'inferred',
          quote: 'I will send the client recap by next Friday.',
          assignment_status: 'confirmed',
        },
        {
          task: 'Post the slide deck in the shared folder.',
          owner: 'Noah Reed',
          deadline: '2026-03-11',
          deadline_resolution: 'inferred',
          quote: 'Tomorrow morning, yes.',
          assignment_status: 'confirmed',
        },
        {
          task: 'Refresh the FAQ.',
          owner: 'Lea Cho',
          deadline: '2026-04-10',
          deadline_resolution: 'inferred',
          quote: 'We should maybe refresh the FAQ next month.',
          assignment_status: 'inferred',
        },
      ],
      ambiguous_items: [],
      grounding_audit: {
        applied: false,
        findings: [],
        notes: ['v1 invents calendar days even when the meeting date field is empty.'],
      },
    },
    v2: {
      decisions: [
        {
          statement: 'Noah will send the client recap next Friday, not this Friday.',
          status: 'confirmed',
          quote: 'Yes. Next Friday. I am not doing it this Friday.',
        },
      ],
      action_items: [
        {
          task: 'Send the client recap.',
          owner: 'Noah Reed',
          deadline: 'TBD',
          deadline_resolution: 'unstated',
          quote: 'I will send the client recap by next Friday.',
          assignment_status: 'confirmed',
        },
        {
          task: 'Post the slide deck in the shared folder.',
          owner: 'Noah Reed',
          deadline: 'TBD',
          deadline_resolution: 'unstated',
          quote: 'Tomorrow morning, yes. I will put it in the shared folder.',
          assignment_status: 'confirmed',
        },
      ],
      ambiguous_items: [
        {
          description: 'FAQ refresh next month',
          quote: 'We should maybe refresh the FAQ next month. I am not locking that.',
          reason: 'Maybe plus an explicit non-decision. Not confirmed work.',
        },
      ],
      grounding_audit: {
        applied: true,
        findings: [
          {
            target: 'Recap deadline 2026-03-20',
            issue: 'Meeting date is empty, so next Friday cannot become a calendar day.',
            action: 'corrected',
          },
          {
            target: 'Deck deadline 2026-03-11',
            issue: 'Tomorrow has no anchor date without a meeting date.',
            action: 'corrected',
          },
          {
            target: 'FAQ refresh as a confirmed decision',
            issue: 'Lea said maybe and I am not locking that.',
            action: 'flagged',
          },
        ],
        notes: ['No meeting date. Relative phrases stay TBD until a human supplies the calendar.'],
      },
    },
  },
  'dual-owners': {
    v1: {
      decisions: [
        {
          statement: 'Rina and Omar will co-write the weekend runbook.',
          status: 'confirmed',
          quote: 'Okay we both want it.',
        },
      ],
      action_items: [
        {
          task: 'Write the weekend runbook.',
          owner: 'Rina Das and Omar Felix',
          deadline: '2026-03-11',
          deadline_resolution: 'relative',
          quote: 'I will write the weekend runbook tonight.',
          assignment_status: 'inferred',
        },
      ],
      ambiguous_items: [],
      grounding_audit: {
        applied: false,
        findings: [],
        notes: ['v1 merges two offers into one joint owner and treats tonight as a firm date.'],
      },
    },
    v2: {
      decisions: [
        {
          statement:
            'The lead needs a single named owner for the runbook. Joint editing is rejected.',
          status: 'confirmed',
          quote: 'I need one name. You two figure it out. Do not both edit the same file.',
        },
      ],
      action_items: [],
      ambiguous_items: [
        {
          description: 'Weekend runbook has two offers and no accepted single owner.',
          quote: 'Okay we both want it.',
          reason:
            'Rina offered. Omar offered. Omar then offered to drop off only if Rina wants it alone. She refused that. Unassigned.',
        },
        {
          description: 'Omar backup offer if Rina wants the runbook',
          quote: 'Then I can drop off if Rina wants it.',
          reason: 'Backup offer is not co-ownership.',
        },
      ],
      grounding_audit: {
        applied: true,
        findings: [
          {
            target: 'Joint owner Rina Das and Omar Felix',
            issue: 'Chair asked for one name. Neither person is the sole accepted owner.',
            action: 'flagged',
          },
          {
            target: 'Deadline tonight 2026-03-11',
            issue: 'The task itself is not confirmed, so the relative date cannot stay.',
            action: 'removed',
          },
        ],
        notes: ['Dual offers stay in Flagged Ambiguities until a human picks one owner.'],
      },
    },
  },
  tentative: {
    v1: {
      decisions: [
        {
          statement: 'Launch next Tuesday if QA is green.',
          status: 'confirmed',
          quote: 'Maybe we should launch next Tuesday if QA is green.',
        },
      ],
      action_items: [
        {
          task: 'Launch the product.',
          owner: 'Kira Bell',
          deadline: '2026-03-17',
          deadline_resolution: 'relative',
          quote: 'Maybe we should launch next Tuesday if QA is green.',
          assignment_status: 'inferred',
        },
        {
          task: 'Block Tuesday on the calendar.',
          owner: 'Tom Hale',
          deadline: '2026-03-17',
          deadline_resolution: 'relative',
          quote: 'I will still block Tuesday on my calendar just in case.',
          assignment_status: 'confirmed',
        },
      ],
      ambiguous_items: [],
      grounding_audit: {
        applied: false,
        findings: [],
        notes: [
          'v1 promotes maybe we should into a launch decision and copies next Tuesday onto both people.',
        ],
      },
    },
    v2: {
      decisions: [
        {
          statement: 'The launch date is not decided today.',
          status: 'confirmed',
          quote: 'The launch is not a decision today.',
        },
      ],
      action_items: [],
      ambiguous_items: [
        {
          description: 'Possible launch next Tuesday if QA is green',
          quote: 'Maybe we should launch next Tuesday if QA is green.',
          reason: 'Maybe, if, and an explicit non-decision. Not a confirmed launch.',
        },
        {
          description: 'Tom blocking Tuesday on his calendar',
          quote: 'I will still block Tuesday on my calendar just in case.',
          reason: 'Kira labeled that optional. Not an assigned task.',
        },
      ],
      grounding_audit: {
        applied: true,
        findings: [
          {
            target: 'Launch next Tuesday as a confirmed decision',
            issue: 'Conditional maybe, then Kira said the launch is not a decision today.',
            action: 'corrected',
          },
          {
            target: 'Kira owns a Tuesday launch',
            issue: 'No acceptance of a launch task. Owner was inferred.',
            action: 'removed',
          },
          {
            target: 'Tom calendar block as an action item',
            issue: 'Chair called it optional.',
            action: 'flagged',
          },
        ],
        notes: ['Tentative phrasing cannot keep a firm calendar deadline.'],
      },
    },
  },
}

export function matchPreset(transcript: string, meetingDate: string): EdgePreset | undefined {
  const normalized = normalizeTranscript(transcript)
  const relative = normalizeTranscript(RELATIVE_TRANSCRIPT)
  if (normalized === relative) {
    return meetingDate.trim()
      ? edgePresets.find((item) => item.id === 'relative-dated')
      : edgePresets.find((item) => item.id === 'relative-undated')
  }
  return edgePresets.find(
    (item) =>
      item.id !== 'relative-dated' &&
      item.id !== 'relative-undated' &&
      normalizeTranscript(item.transcript) === normalized,
  )
}

export function getEdgeDemo(id: string, version: 'v1' | 'v2'): PipelineResult | undefined {
  return edgeOutputs[id]?.[version]
}
