// per-agent palette, shared by the stage and timelines so each agent keeps
// one colour. cycles when agents outnumber hues

const agentHues = ['#3b6ea5', '#a65420', '#3f7d4e', '#6d4aa0', '#596673']

export const agentColor = (agent: number) => agentHues[agent % agentHues.length]
