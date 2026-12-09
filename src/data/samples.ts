import type { SampleMeeting } from '../types.ts'

export const samples: SampleMeeting[] = [
  {
    id: 'sprint',
    title: 'Software sprint sync',
    summary:
      'A messy checkout-team standup with relative dates, a rejected invoice rewrite, and a “someone should” that later gets an owner.',
    meetingDate: '2026-03-10',
    participants:
      'Maya Chen (eng lead), Jordan Park (backend), Priya Nair (frontend), Sam Okonkwo (QA)',
    transcript: `SPRINT 14 STANDUP — Northwind Checkout
Tue 10 Mar 2026, 10:02–10:41
Zoom auto-caption, lightly cleaned.

MAYA CHEN (eng lead): Okay, we are late. Jordan, checkout 500s. What is actually happening.

JORDAN PARK (backend): The 500s are from the tax service timeout. I can add a retry with a cached fallback. I will have a PR by Friday.

MAYA: Friday this week?

JORDAN: Yeah. This Friday. If the vendor docs are wrong it might slip to Monday, but I am targeting Friday.

PRIYA NAIR (frontend): The empty-cart state still shows the old coupon field. I thought we decided to kill coupons in Q1.

MAYA: We did. Coupons are out. Priya, remove that field today if you can. If not, tomorrow morning.

PRIYA: Today is tight. Tomorrow morning.

SAM OKONKWO (QA): Who is writing the regression cases for tax fallback? I can do them once Jordan’s PR is up.

MAYA: Sam owns QA for that. Jordan, ping Sam when the PR is ready.

SAM: Also, do we want visual regression on the empty cart? I was thinking maybe Percy, or we could just do it by hand this sprint.

PRIYA: Let’s not add Percy this sprint. We do not have budget sign-off.

MAYA: Agreed. Manual check this sprint. We can talk Percy next quarter. That is a discussion, not a decision to buy anything.

JORDAN: Should I also rewrite the invoice PDF while I am in there? It is messy.

MAYA: No. Do not touch invoices. Scope is tax fallback and the coupon field. That is it.

PRIYA: One more: the banner copy. Marketing sent three versions. We have not picked one.

MAYA: Leave the current banner. We will pick copy in Thursday’s marketing sync. That is not ours today.

SAM: Remind me, is the Friday demo still on?

MAYA: Demo is Friday at 2pm. Priya, can you record a two-minute walkthrough if Jordan’s PR lands?

PRIYA: If it lands Thursday I can. If it lands Friday morning I probably cannot.

JORDAN: I will flag by Thursday noon either way.

MAYA: Good. Action for Jordan: tax retry plus cached fallback, PR by Friday, status ping Thursday noon. Priya: coupon field gone by tomorrow morning. Sam: regression cases after the PR. Nobody owns the banner copy until Thursday.

SAM: Oh, and someone should update the runbook.

MAYA: Someone is not an owner. Jordan, add a runbook note in the same PR.

JORDAN: Okay.

PRIYA: Are we still thinking about moving checkout to the new design system? I could spike it.

MAYA: Spike is fine on your own time. It is not a sprint commitment. Do not put it on the board.`,
  },
  {
    id: 'club',
    title: 'Student club event planning',
    summary:
      'A film-society meeting with a locked date, an unconfirmed room, a missing publicity owner, and several ideas left unassigned.',
    meetingDate: '2026-04-02',
    participants:
      'Aisha Rahman (president), Ben Cole (treasurer), Linh Tran (programming). Publicity was invited and did not attend.',
    transcript: `CAMPUS FILM SOCIETY — Spring Screening Night
Thu 2 Apr 2026, 18:15, Student Union 204

AISHA RAHMAN (president): We locked the date, right? April 24, Friday, 7pm, Recital Hall if we get it.

BEN COLE (treasurer): Recital Hall is a request. Facilities has not confirmed. Backup is Lecture Theatre 3, which we can have for sure.

AISHA: So the date is confirmed, the room is not. Linh, you were going to email facilities.

LINH TRAN: I drafted it. I have not sent it. I can send it tonight.

AISHA: Please send it tonight. Ask for Recital Hall first.

BEN: Budget. Catering quote from Bean & Co is 420. The cheap option is grocery-store snacks at about 90. We have not voted.

AISHA: I think we should go grocery-store. We are a film club, not a gala.

LINH: People liked the coffee last year though.

BEN: We can do grocery snacks and a coffee urn. That is maybe 140. I need a decision because the grant report is due next Wednesday.

AISHA: Okay, we are doing snacks plus a coffee urn, cap 150. Ben, that is yours.

BEN: I will place the order once the room is confirmed. If we do not know the room I do not know the headcount.

AISHA: Fair. So catering waits on facilities.

AISHA: Publicity. Someone from publicity was supposed to join. They are not here. We need a poster.

LINH: I can ask Maya in publicity. I do not want to own the poster. I do not design.

AISHA: Then we still do not have a poster owner. Linh, please ask Maya by Saturday, and if she says no, bring it back to the group chat. Until then, poster is unassigned.

BEN: Tickets. Are we charging?

AISHA: I do not want to charge students. We could put a donation box.

LINH: Donation box is fine. That is not really a task for anyone specific.

AISHA: Ben, bring a cash box. That is a task. Donation, not tickets. That is decided.

LINH: Film rights. I thought we were showing the 2019 restoration of The Hour After. We never confirmed we can screen it.

AISHA: We cannot confirm the film until rights are checked. Linh, email the distributor tomorrow. If they say no, we pick a backup next meeting. Do not post the title on the poster until that is cleared.

BEN: I can look at rights too if Linh is busy.

LINH: I will do it. Tomorrow.

AISHA: Last thing: we should maybe invite the dean. Or not. It might make it stiff.

BEN: Let’s not decide that tonight.

AISHA: Agreed. Dean invite is tabled.`,
  },
  {
    id: 'vendor',
    title: 'Vendor and budget review',
    summary:
      'A 28-minute tooling review that mixes a free pilot, an explicit non-purchase, optional homework, and thinking out loud.',
    meetingDate: '2026-02-18',
    participants: 'Elena Voss (ops), Marcus Hill (finance), Deepti Shah (procurement)',
    transcript: `Q1 TOOLING REVIEW — Ops / Finance / Procurement
Wed 18 Feb 2026, 14:00, 28 minutes

ELENA VOSS (ops): I will be quick. We have three vendors for the incident pager: PagerTree at 9.6k a year, OnCallbox at 7.1k, and staying on the current stack which is 4.2k but the on-call rotation hates it.

MARCUS HILL (finance): Current stack is already in the budget. Anything above 5k needs a 2026 exception.

DEEPTI SHAH (procurement): PagerTree sent a 14-day pilot. We have not signed anything. I need to say this clearly: no one is authorized to start a paid plan.

ELENA: Understood. I want PagerTree. The team wants PagerTree. That is my recommendation, not a purchase.

MARCUS: Recommendation noted. We are not buying PagerTree today.

ELENA: Can we at least run the pilot?

DEEPTI: Pilot is free. Elena can run the pilot. I will send the pilot form today. That is not a contract.

MARCUS: Fine. Pilot only.

ELENA: Logging. We talked about moving off self-hosted Loki to Grafana Cloud. That is around 18k. I know that is a stretch.

MARCUS: That is a stretch into next year’s capital conversation. Do not treat it as a Q1 item. No action this quarter except Elena can write a one-pager if she wants. Optional.

ELENA: I will write the one-pager by end of month.

MARCUS: Optional, Elena. If it slips, it slips.

DEEPTI: For the pager pilot, who is the technical owner?

ELENA: I will own the pilot. Two weeks. I will report back in the March 4 ops meeting.

DEEPTI: I will own vendor communication. Marcus, do you need a budget hold?

MARCUS: No hold. There is no purchase. If the pilot is positive we bring a proposal to the April budget committee. That committee meeting is the deadline for a real decision, not now.

ELENA: Should we cancel the current vendor to make room?

MARCUS: Absolutely not. Do not cancel anything.

DEEPTI: I will send Elena the pilot form today, and I will note in the vendor file that this is evaluation only.

ELENA: One more idea: we could bundle logging and paging with one vendor for a discount. I have not asked anyone. Just thinking out loud.

MARCUS: Park that. Ideas are not decisions.

DEEPTI: I will need a written evaluation rubric for the pilot. Elena, can you draft that before the pilot starts?

ELENA: Yes. Rubric by Friday.

MARCUS: Friday the 20th?

ELENA: This Friday, yes.`,
  },
]

export function matchSample(transcript: string): SampleMeeting | undefined {
  const normalized = normalizeTranscript(transcript)
  return samples.find((sample) => normalizeTranscript(sample.transcript) === normalized)
}

export function normalizeTranscript(value: string): string {
  return value.replace(/\r\n/g, '\n').trim()
}
