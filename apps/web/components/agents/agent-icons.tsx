import { LineChart, MessageCircle, PenLine, Radar, Scissors, Send, ShieldCheck, type LucideIcon } from 'lucide-react'

import type { Department } from '@/lib/agents-page/flow'
import type { AgentKey } from '@/lib/agents-page/roster'

/** One icon per agent (D218), shared by the map, the loop and the cards. */
export const AGENT_ICON: Record<AgentKey, LucideIcon> = {
  trend_scout: Radar,
  remake_producer: PenLine,
  multiplier: Scissors,
  compliance: ShieldCheck,
  client_concierge: MessageCircle,
  publisher: Send,
  performance_analyst: LineChart,
}

export const DEPARTMENT_OF: Record<AgentKey, Department> = {
  trend_scout: 'research',
  remake_producer: 'content',
  multiplier: 'content',
  compliance: 'gate',
  client_concierge: 'growth',
  publisher: 'growth',
  performance_analyst: 'growth',
}

export const DEPARTMENT_NAME: Record<Department, string> = {
  research: 'Research',
  content: 'Content',
  gate: 'Quality gate',
  growth: 'Client & growth',
}
