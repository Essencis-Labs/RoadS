// The texts of the Dashboard's "Uso de IA na semana": the usage of the last report SENT, the same numbers the
// e-mail of the week carried, so they stay in Portuguese like the report itself. Pure on purpose: no
// "server-only", no "@/" imports.

export const USAGE_WEEK = {
  title: "Uso de IA na semana",
  sameAsReport: "o mesmo do resumo da semana",
  previous: "semana anterior",
  next: "próxima",
  navLabel: "Navegar entre as semanas enviadas",
  messages: "Mensagens",
  inputTokens: "Tokens de entrada",
  outputTokens: "Tokens de saída",
  agentHours: "Horas de agente",
  agentHoursCaption: "soma do tempo de todos os agentes",
  sessionsSubagents: "Sessões · subagentes",
  requests: "Requisições",
  models: "Modelos",
  heatTitle: "Mensagens por hora",
  less: "menos",
  more: "mais",
  hoursTitle: "Horas por dia",
  day: "Dia",
  total: "Total",
  none: "—",
  hoursNote:
    "Hora de agente: soma dos minutos de todos os agentes, que trabalham vários ao mesmo tempo. Ativo = duas mensagens do mesmo agente com até 5 min de intervalo; teste longo sem saída conta como parado. Pedidos: primeiro e último pedido digitado no dia.",
  noFronts: "Esta semana mostra só os totais do resumo: a medição por computador e plataforma começou depois.",
} as const;

/** "<machine> agente": a column of the per-day table. */
export const machineAgentColumn = (machine: string): string => `${machine} agente`;
/** "Pedidos <machine>": first and last typed prompt of the day on that machine. */
export const machinePromptsColumn = (machine: string): string => `Pedidos ${machine}`;
/** "<platform> · lido em DD/MM": the card of a platform read from its own page. */
export const platformTitle = (name: string, readAt: string): string => `${name} · lido em ${readAt}`;
/** "21/11 a 27/11". */
export const rangeLabel = (from: string, to: string): string => `${from} a ${to}`;
/** "A", "A e B", "A, B e C". */
export const joinNames = (names: string[]): string =>
  names.length <= 1 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} e ${names[names.length - 1]}`;
