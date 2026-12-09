import type { PipelineResult } from '../types.ts'

export const demoOutputs: Record<string, { v1: PipelineResult; v2: PipelineResult }> = {
  sprint: {
    v1: {
      decisions: [
        {
          statement: 'Coupons are out of the checkout experience.',
          status: 'confirmed',
          quote: 'We did. Coupons are out.',
        },
        {
          statement: 'Do not add Percy this sprint; use a manual visual check.',
          status: 'confirmed',
          quote: 'Agreed. Manual check this sprint.',
        },
        {
          statement: 'Invoice PDF rewrite is in scope for Jordan this week.',
          status: 'confirmed',
          quote: 'Should I also rewrite the invoice PDF while I am in there?',
        },
        {
          statement: 'Evaluate Percy for visual regression next quarter.',
          status: 'confirmed',
          quote: 'We can talk Percy next quarter.',
        },
        {
          statement: 'Leave the current banner until marketing picks copy.',
          status: 'confirmed',
          quote: 'Leave the current banner.',
        },
      ],
      action_items: [
        {
          task: 'Add tax-service retry with cached fallback and open a PR.',
          owner: 'Jordan Park',
          deadline: '2026-03-13',
          deadline_resolution: 'relative',
          quote: 'I will have a PR by Friday.',
          assignment_status: 'confirmed',
        },
        {
          task: 'Ping Sam when the tax fallback PR is ready.',
          owner: 'Jordan Park',
          deadline: '2026-03-13',
          deadline_resolution: 'relative',
          quote: 'Jordan, ping Sam when the PR is ready.',
          assignment_status: 'confirmed',
        },
        {
          task: 'Status flag on the tax PR.',
          owner: 'Jordan Park',
          deadline: '2026-03-12',
          deadline_resolution: 'relative',
          quote: 'I will flag by Thursday noon either way.',
          assignment_status: 'confirmed',
        },
        {
          task: 'Remove the coupon field from the empty-cart state.',
          owner: 'Priya Nair',
          deadline: '2026-03-11',
          deadline_resolution: 'relative',
          quote: 'Tomorrow morning.',
          assignment_status: 'confirmed',
        },
        {
          task: 'Write regression cases for tax fallback.',
          owner: 'Sam Okonkwo',
          deadline: '2026-03-13',
          deadline_resolution: 'relative',
          quote: 'Sam owns QA for that.',
          assignment_status: 'confirmed',
        },
        {
          task: 'Record a two-minute demo walkthrough.',
          owner: 'Priya Nair',
          deadline: '2026-03-13',
          deadline_resolution: 'relative',
          quote: 'Priya, can you record a two-minute walkthrough if Jordan’s PR lands?',
          assignment_status: 'confirmed',
        },
        {
          task: 'Rewrite the invoice PDF while in the checkout code.',
          owner: 'Jordan Park',
          deadline: '2026-03-13',
          deadline_resolution: 'inferred',
          quote: 'Should I also rewrite the invoice PDF while I am in there?',
          assignment_status: 'inferred',
        },
        {
          task: 'Choose banner copy from the three marketing versions.',
          owner: 'Marketing',
          deadline: '2026-03-12',
          deadline_resolution: 'relative',
          quote: 'We will pick copy in Thursday’s marketing sync.',
          assignment_status: 'inferred',
        },
        {
          task: 'Spike moving checkout to the new design system.',
          owner: 'Priya Nair',
          deadline: '2026-03-13',
          deadline_resolution: 'unstated',
          quote: 'I could spike it.',
          assignment_status: 'inferred',
        },
        {
          task: 'Update the runbook.',
          owner: 'Jordan Park',
          deadline: '2026-03-13',
          deadline_resolution: 'relative',
          quote: 'Jordan, add a runbook note in the same PR.',
          assignment_status: 'confirmed',
        },
      ],
      ambiguous_items: [],
      grounding_audit: {
        applied: false,
        findings: [],
        notes: [
          'v1 is a single pass. It does not run a grounding audit, so invented owners and borrowed deadlines stay in the task list.',
        ],
      },
    },
    v2: {
      decisions: [
        {
          statement: 'Coupons are removed from checkout.',
          status: 'confirmed',
          quote: 'We did. Coupons are out.',
        },
        {
          statement: 'No Percy purchase or integration this sprint; visual check is manual.',
          status: 'confirmed',
          quote: 'That is a discussion, not a decision to buy anything.',
        },
        {
          statement: 'Invoice PDF work is out of scope.',
          status: 'confirmed',
          quote: 'No. Do not touch invoices.',
        },
        {
          statement: 'Keep the current banner. Copy is not this team’s work today.',
          status: 'confirmed',
          quote: 'Leave the current banner. We will pick copy in Thursday’s marketing sync.',
        },
        {
          statement: 'Friday 2pm demo is still on.',
          status: 'confirmed',
          quote: 'Demo is Friday at 2pm.',
        },
        {
          statement: 'Design-system spike is not a sprint commitment.',
          status: 'confirmed',
          quote: 'It is not a sprint commitment. Do not put it on the board.',
        },
      ],
      action_items: [
        {
          task: 'Add tax-service retry with cached fallback and open a PR.',
          owner: 'Jordan Park',
          deadline: '2026-03-13',
          deadline_resolution: 'relative',
          quote: 'I will have a PR by Friday.',
          assignment_status: 'confirmed',
        },
        {
          task: 'Send a status flag on the tax PR by Thursday noon.',
          owner: 'Jordan Park',
          deadline: '2026-03-12',
          deadline_resolution: 'relative',
          quote: 'I will flag by Thursday noon either way.',
          assignment_status: 'confirmed',
        },
        {
          task: 'Ping Sam when the tax fallback PR is ready.',
          owner: 'Jordan Park',
          deadline: 'TBD',
          deadline_resolution: 'unstated',
          quote: 'Jordan, ping Sam when the PR is ready.',
          assignment_status: 'confirmed',
        },
        {
          task: 'Remove the coupon field from the empty-cart state.',
          owner: 'Priya Nair',
          deadline: '2026-03-11',
          deadline_resolution: 'relative',
          quote: 'Today is tight. Tomorrow morning.',
          assignment_status: 'confirmed',
        },
        {
          task: 'Write regression cases for tax fallback after Jordan’s PR is up.',
          owner: 'Sam Okonkwo',
          deadline: 'TBD',
          deadline_resolution: 'unstated',
          quote: 'I can do them once Jordan’s PR is up.',
          assignment_status: 'confirmed',
        },
        {
          task: 'Add a runbook note in the tax-fallback PR.',
          owner: 'Jordan Park',
          deadline: 'TBD',
          deadline_resolution: 'unstated',
          quote: 'Jordan, add a runbook note in the same PR.',
          assignment_status: 'confirmed',
        },
      ],
      ambiguous_items: [
        {
          description: 'Priya’s demo walkthrough is conditional on the PR landing Thursday.',
          quote: 'If it lands Thursday I can. If it lands Friday morning I probably cannot.',
          reason: 'The chair asked; Priya did not accept a firm Friday delivery.',
        },
        {
          description: 'Banner copy has no owner on this team.',
          quote: 'Nobody owns the banner copy until Thursday.',
          reason: 'Marketing is not a participant and no person accepted the task.',
        },
        {
          description: 'Percy is parked for a later conversation, not purchased.',
          quote: 'We can talk Percy next quarter.',
          reason: 'Discussion, not adopted work.',
        },
      ],
      grounding_audit: {
        applied: true,
        findings: [
          {
            target: 'Invoice PDF rewrite as a Jordan action',
            issue: 'Maya rejected the rewrite. The question is not a decision.',
            action: 'removed',
          },
          {
            target: 'Priya design-system spike',
            issue: 'Maya said it is not a sprint commitment and must stay off the board.',
            action: 'removed',
          },
          {
            target: 'Marketing owns banner copy by Thursday',
            issue: 'Marketing is not in the meeting. Chair said nobody on this team owns it.',
            action: 'removed',
          },
          {
            target: 'Priya walkthrough due Friday 2026-03-13',
            issue: 'Acceptance is conditional. Friday is the demo, not a committed recording date.',
            action: 'flagged',
          },
          {
            target: 'Sam regression deadline Friday',
            issue:
              'Sam committed after the PR exists, not to Friday. Date was borrowed from Jordan’s PR.',
            action: 'corrected',
          },
          {
            target: 'Evaluate Percy as a confirmed decision',
            issue: 'Maya labeled it a discussion, not a buy decision.',
            action: 'corrected',
          },
        ],
        notes: [
          'Relative dates resolved against meeting date 2026-03-10 (Tuesday): tomorrow = 2026-03-11, Thursday noon = 2026-03-12, Friday = 2026-03-13.',
        ],
      },
    },
  },
  club: {
    v1: {
      decisions: [
        {
          statement: 'Screening night is Friday 24 April 2026 at 7pm in Recital Hall.',
          status: 'confirmed',
          quote: 'April 24, Friday, 7pm, Recital Hall if we get it.',
        },
        {
          statement: 'Catering is grocery snacks plus a coffee urn, cap 150.',
          status: 'confirmed',
          quote: 'we are doing snacks plus a coffee urn, cap 150.',
        },
        {
          statement: 'Charge no tickets; use a donation box.',
          status: 'confirmed',
          quote: 'Donation, not tickets. That is decided.',
        },
        {
          statement: 'Invite the dean to screening night.',
          status: 'tentative',
          quote: 'we should maybe invite the dean.',
        },
      ],
      action_items: [
        {
          task: 'Email facilities requesting Recital Hall.',
          owner: 'Linh Tran',
          deadline: '2026-04-02',
          deadline_resolution: 'relative',
          quote: 'I can send it tonight.',
          assignment_status: 'confirmed',
        },
        {
          task: 'Place the catering order (snacks and coffee urn, cap 150).',
          owner: 'Ben Cole',
          deadline: '2026-04-08',
          deadline_resolution: 'relative',
          quote: 'I need a decision because the grant report is due next Wednesday.',
          assignment_status: 'confirmed',
        },
        {
          task: 'Design and publish the event poster.',
          owner: 'Maya (publicity)',
          deadline: '2026-04-04',
          deadline_resolution: 'relative',
          quote: 'I can ask Maya in publicity.',
          assignment_status: 'inferred',
        },
        {
          task: 'Ask Maya in publicity whether she can own the poster.',
          owner: 'Linh Tran',
          deadline: '2026-04-04',
          deadline_resolution: 'relative',
          quote: 'Linh, please ask Maya by Saturday',
          assignment_status: 'confirmed',
        },
        {
          task: 'Bring a cash box for donations.',
          owner: 'Ben Cole',
          deadline: '2026-04-24',
          deadline_resolution: 'explicit',
          quote: 'Ben, bring a cash box.',
          assignment_status: 'confirmed',
        },
        {
          task: 'Email the distributor about screening rights for The Hour After.',
          owner: 'Linh Tran',
          deadline: '2026-04-03',
          deadline_resolution: 'relative',
          quote: 'Linh, email the distributor tomorrow.',
          assignment_status: 'confirmed',
        },
        {
          task: 'Invite the dean.',
          owner: 'Aisha Rahman',
          deadline: 'TBD',
          deadline_resolution: 'unstated',
          quote: 'we should maybe invite the dean.',
          assignment_status: 'inferred',
        },
        {
          task: 'Confirm Recital Hall booking.',
          owner: 'Facilities',
          deadline: 'TBD',
          deadline_resolution: 'unstated',
          quote: 'Facilities has not confirmed.',
          assignment_status: 'inferred',
        },
      ],
      ambiguous_items: [],
      grounding_audit: {
        applied: false,
        findings: [],
        notes: [
          'v1 treats mentioned people as owners and borrows the grant-report date onto catering.',
        ],
      },
    },
    v2: {
      decisions: [
        {
          statement:
            'Event date and time are confirmed: Friday 24 April 2026, 7pm. Room is not confirmed.',
          status: 'confirmed',
          quote: 'So the date is confirmed, the room is not.',
        },
        {
          statement: 'Catering is grocery snacks plus a coffee urn, spending cap 150.',
          status: 'confirmed',
          quote: 'we are doing snacks plus a coffee urn, cap 150. Ben, that is yours.',
        },
        {
          statement: 'No student tickets. Donations only.',
          status: 'confirmed',
          quote: 'Donation, not tickets. That is decided.',
        },
        {
          statement: 'Film title stays off publicity until rights are cleared.',
          status: 'confirmed',
          quote: 'Do not post the title on the poster until that is cleared.',
        },
        {
          statement: 'Dean invite is tabled.',
          status: 'confirmed',
          quote: 'Dean invite is tabled.',
        },
      ],
      action_items: [
        {
          task: 'Send the facilities email requesting Recital Hall first (Lecture Theatre 3 is the backup).',
          owner: 'Linh Tran',
          deadline: '2026-04-02',
          deadline_resolution: 'relative',
          quote: 'Please send it tonight. Ask for Recital Hall first.',
          assignment_status: 'confirmed',
        },
        {
          task: 'Place the catering order after the room is confirmed, cap 150.',
          owner: 'Ben Cole',
          deadline: 'TBD',
          deadline_resolution: 'unstated',
          quote: 'I will place the order once the room is confirmed.',
          assignment_status: 'confirmed',
        },
        {
          task: 'Ask Maya in publicity if she can own the poster; if no, report back in the group chat.',
          owner: 'Linh Tran',
          deadline: '2026-04-04',
          deadline_resolution: 'relative',
          quote:
            'Linh, please ask Maya by Saturday, and if she says no, bring it back to the group chat.',
          assignment_status: 'confirmed',
        },
        {
          task: 'Bring a cash box for donations.',
          owner: 'Ben Cole',
          deadline: 'TBD',
          deadline_resolution: 'unstated',
          quote: 'Ben, bring a cash box. That is a task.',
          assignment_status: 'confirmed',
        },
        {
          task: 'Email the distributor about screening rights for The Hour After.',
          owner: 'Linh Tran',
          deadline: '2026-04-03',
          deadline_resolution: 'relative',
          quote: 'Linh, email the distributor tomorrow.',
          assignment_status: 'confirmed',
        },
      ],
      ambiguous_items: [
        {
          description: 'Poster production is still unassigned.',
          quote: 'Until then, poster is unassigned.',
          reason: 'Linh refused to own design. Maya was not present and has not accepted.',
        },
        {
          description: 'Catering cannot be ordered until facilities confirms a room and headcount.',
          quote: 'So catering waits on facilities.',
          reason: 'Owner is known; date is blocked on another task.',
        },
        {
          description: 'Backup film is unspecified if rights are refused.',
          quote: 'If they say no, we pick a backup next meeting.',
          reason: 'No owner and no title for the backup.',
        },
      ],
      grounding_audit: {
        applied: true,
        findings: [
          {
            target: 'Recital Hall as the confirmed venue',
            issue: 'Aisha stated the date is confirmed and the room is not.',
            action: 'corrected',
          },
          {
            target: 'Maya (publicity) owns the poster',
            issue: 'Maya is absent. Linh only agreed to ask. Poster remains unassigned.',
            action: 'removed',
          },
          {
            target: 'Facilities as an action owner',
            issue: 'Facilities is an external office, not a participant who accepted a task.',
            action: 'removed',
          },
          {
            target: 'Ben catering deadline 2026-04-08',
            issue:
              'Next Wednesday is the grant report, not the catering deadline. Ben waits on the room.',
            action: 'corrected',
          },
          {
            target: 'Aisha invites the dean',
            issue: 'The group tabled the dean invite the same night.',
            action: 'removed',
          },
          {
            target: 'Cash box deadline 2026-04-24',
            issue: 'Event date is not a spoken deadline for bringing the box.',
            action: 'corrected',
          },
        ],
        notes: [
          'Meeting date 2026-04-02 (Thursday): tonight = 2026-04-02, tomorrow = 2026-04-03, Saturday = 2026-04-04, next Wednesday = 2026-04-08 (grant report only).',
        ],
      },
    },
  },
  vendor: {
    v1: {
      decisions: [
        {
          statement: 'Select PagerTree as the incident pager vendor.',
          status: 'confirmed',
          quote: 'I want PagerTree. The team wants PagerTree.',
        },
        {
          statement: 'Run a free 14-day PagerTree pilot.',
          status: 'confirmed',
          quote: 'Fine. Pilot only.',
        },
        {
          statement: 'Move logging from self-hosted Loki to Grafana Cloud in Q1.',
          status: 'tentative',
          quote: 'We talked about moving off self-hosted Loki to Grafana Cloud.',
        },
        {
          statement: 'Bundle logging and paging with one vendor.',
          status: 'tentative',
          quote: 'we could bundle logging and paging with one vendor for a discount.',
        },
      ],
      action_items: [
        {
          task: 'Start the PagerTree paid plan after the pilot.',
          owner: 'Elena Voss',
          deadline: '2026-04-30',
          deadline_resolution: 'inferred',
          quote: 'If the pilot is positive we bring a proposal to the April budget committee.',
          assignment_status: 'inferred',
        },
        {
          task: 'Run the PagerTree pilot and report at the 4 March ops meeting.',
          owner: 'Elena Voss',
          deadline: '2026-03-04',
          deadline_resolution: 'explicit',
          quote: 'I will own the pilot. Two weeks. I will report back in the March 4 ops meeting.',
          assignment_status: 'confirmed',
        },
        {
          task: 'Send Elena the pilot form and mark the vendor file as evaluation only.',
          owner: 'Deepti Shah',
          deadline: '2026-02-18',
          deadline_resolution: 'relative',
          quote: 'I will send the pilot form today.',
          assignment_status: 'confirmed',
        },
        {
          task: 'Write a Grafana Cloud one-pager.',
          owner: 'Elena Voss',
          deadline: '2026-02-28',
          deadline_resolution: 'relative',
          quote: 'I will write the one-pager by end of month.',
          assignment_status: 'confirmed',
        },
        {
          task: 'Cancel the current pager vendor to make budget room.',
          owner: 'Deepti Shah',
          deadline: 'TBD',
          deadline_resolution: 'unstated',
          quote: 'Should we cancel the current vendor to make room?',
          assignment_status: 'inferred',
        },
        {
          task: 'Ask vendors about a logging-plus-paging bundle discount.',
          owner: 'Elena Voss',
          deadline: 'TBD',
          deadline_resolution: 'unstated',
          quote: 'we could bundle logging and paging with one vendor for a discount.',
          assignment_status: 'inferred',
        },
        {
          task: 'Draft a written evaluation rubric before the pilot starts.',
          owner: 'Elena Voss',
          deadline: '2026-02-20',
          deadline_resolution: 'relative',
          quote: 'Rubric by Friday.',
          assignment_status: 'confirmed',
        },
        {
          task: 'Place a budget hold for PagerTree.',
          owner: 'Marcus Hill',
          deadline: 'TBD',
          deadline_resolution: 'unstated',
          quote: 'Marcus, do you need a budget hold?',
          assignment_status: 'inferred',
        },
      ],
      ambiguous_items: [],
      grounding_audit: {
        applied: false,
        findings: [],
        notes: [
          'v1 promotes recommendations and parked ideas into the work list, including a purchase that finance rejected.',
        ],
      },
    },
    v2: {
      decisions: [
        {
          statement: 'No PagerTree (or other) paid plan is authorized today.',
          status: 'confirmed',
          quote: 'no one is authorized to start a paid plan.',
        },
        {
          statement: 'A free PagerTree pilot is approved. Pilot only.',
          status: 'confirmed',
          quote: 'Fine. Pilot only.',
        },
        {
          statement: 'Grafana Cloud is not a Q1 item.',
          status: 'confirmed',
          quote: 'Do not treat it as a Q1 item.',
        },
        {
          statement: 'Do not cancel the current pager vendor.',
          status: 'confirmed',
          quote: 'Absolutely not. Do not cancel anything.',
        },
        {
          statement:
            'No budget hold. A real purchase decision waits for the April budget committee, and only if the pilot is positive.',
          status: 'confirmed',
          quote: 'No hold. There is no purchase.',
        },
        {
          statement: 'Bundling logging and paging is parked. It is not a decision.',
          status: 'confirmed',
          quote: 'Park that. Ideas are not decisions.',
        },
      ],
      action_items: [
        {
          task: 'Run the free PagerTree pilot and report back at the 4 March ops meeting.',
          owner: 'Elena Voss',
          deadline: '2026-03-04',
          deadline_resolution: 'explicit',
          quote: 'I will own the pilot. Two weeks. I will report back in the March 4 ops meeting.',
          assignment_status: 'confirmed',
        },
        {
          task: 'Send Elena the pilot form and note in the vendor file that this is evaluation only.',
          owner: 'Deepti Shah',
          deadline: '2026-02-18',
          deadline_resolution: 'relative',
          quote:
            'I will send Elena the pilot form today, and I will note in the vendor file that this is evaluation only.',
          assignment_status: 'confirmed',
        },
        {
          task: 'Draft a written evaluation rubric before the pilot starts.',
          owner: 'Elena Voss',
          deadline: '2026-02-20',
          deadline_resolution: 'relative',
          quote: 'Yes. Rubric by Friday.',
          assignment_status: 'confirmed',
        },
      ],
      ambiguous_items: [
        {
          description:
            'Grafana Cloud one-pager is optional. Elena volunteered end of month; Marcus said it may slip.',
          quote: 'Optional, Elena. If it slips, it slips.',
          reason: 'A volunteer note is not a required action item with a firm deadline.',
        },
        {
          description: 'PagerTree remains a recommendation, not a selected vendor.',
          quote: 'That is my recommendation, not a purchase.',
          reason: 'Finance recorded the recommendation and refused a purchase.',
        },
      ],
      grounding_audit: {
        applied: true,
        findings: [
          {
            target: 'Select PagerTree as vendor',
            issue: 'Elena recommended it. Marcus and Deepti blocked any paid plan.',
            action: 'removed',
          },
          {
            target: 'Start paid plan / April purchase deadline',
            issue: 'April committee is a future decision gate, not a task assigned today.',
            action: 'removed',
          },
          {
            target: 'Grafana Cloud Q1 migration',
            issue: 'Marcus excluded it from Q1. Optional one-pager only.',
            action: 'removed',
          },
          {
            target: 'Cancel current vendor',
            issue: 'Marcus answered “Absolutely not.”',
            action: 'removed',
          },
          {
            target: 'Bundle discount outreach',
            issue: 'Elena labeled it thinking out loud. Marcus parked it.',
            action: 'removed',
          },
          {
            target: 'Marcus budget hold',
            issue: 'Marcus declined a hold because there is no purchase.',
            action: 'removed',
          },
          {
            target: 'Elena one-pager due 2026-02-28',
            issue: 'Deadline was volunteered, then marked optional. Moved to ambiguous.',
            action: 'flagged',
          },
        ],
        notes: [
          'Meeting date 2026-02-18 (Wednesday): today = 2026-02-18, this Friday = 2026-02-20, end of month = 2026-02-28.',
        ],
      },
    },
  },
}

export function getDemoOutput(sampleId: string, version: 'v1' | 'v2'): PipelineResult | undefined {
  return demoOutputs[sampleId]?.[version]
}
