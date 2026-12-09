export interface TeamMember {
  name: string
  enrolment: string
  role: string
  focus: string
}

export const TEAM: TeamMember[] = [
  {
    name: 'Harshit Singh',
    enrolment: 'S24CSEU0731',
    role: 'Prompt architecture',
    focus: 'v0, v1, the JSON schema, and the sample meetings',
  },
  {
    name: 'Aditi Bhutani',
    enrolment: 'S24CSEU2422',
    role: 'Grounding chain',
    focus: 'v2 Step 1, v2 Step 2, v3, and edge presets',
  },
  {
    name: 'Aditya Bhatt',
    enrolment: 'S24CSEU1045',
    role: 'Evaluation',
    focus: 'Gold labels, rubric, sign-off, and the six-case table',
  },
  {
    name: 'Krishna Solanki',
    enrolment: 'S24CSEU0044',
    role: 'Workspace and pipeline',
    focus: 'Generate, live API, privacy, and how to start',
  },
]
