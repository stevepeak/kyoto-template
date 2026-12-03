import {
  CalendarDays,
  ChevronDown,
  type LucideIcon,
  MicVocal,
  Palette,
  Music,
  Piano,
  UserRound,
  Users,
  Wrench,
} from 'lucide-react'

import type { McpToolDomain } from '@/lib/app-mcp'

import { SectionCard } from './section-card'

export type McpTool = {
  name: string
  domain: McpToolDomain
  title: string
  description: string
  readOnly: boolean
}

/** Display order, labels and icons (matching the sidebar) for each domain. */
const DOMAINS: {
  domain: McpToolDomain
  label: string
  icon: LucideIcon
}[] = [
  { domain: 'account', label: 'Account', icon: UserRound },
  { domain: 'songs', label: 'Songs', icon: Music },
  { domain: 'instruments', label: 'Instruments', icon: Piano },
  { domain: 'events', label: 'Events', icon: CalendarDays },
  { domain: 'artists', label: 'Artists', icon: MicVocal },
  { domain: 'fans', label: 'Fans', icon: Users },
  { domain: 'brand', label: 'Brand kit', icon: Palette },
]

/** What an assistant can do once connected — straight from the MCP server. */
export function McpToolsSection({ tools }: { tools: McpTool[] }) {
  return (
    <SectionCard
      title="Available tools"
      description="What a connected assistant can do on your behalf."
      icon={Wrench}
    >
      <div className="divide-y divide-gray-200 overflow-hidden rounded-lg border border-gray-200">
        {DOMAINS.map(({ domain, label, icon: Icon }) => {
          const group = tools.filter((tool) => tool.domain === domain)
          if (group.length === 0) return null
          return (
            <details key={domain} className="group">
              <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2.5 text-sm font-semibold text-gray-900 hover:bg-gray-50 [&::-webkit-details-marker]:hidden">
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-gray-100 text-gray-600">
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                {label}
                <span className="text-xs font-normal text-gray-400">
                  {group.length}
                </span>
                <ChevronDown
                  className="ml-auto h-4 w-4 text-gray-400 transition-transform group-open:rotate-180"
                  aria-hidden="true"
                />
              </summary>
              <ul className="divide-y divide-gray-100 border-t border-gray-100 px-3">
                {group.map((tool) => (
                  <li
                    key={tool.name}
                    className="flex items-start justify-between gap-3 py-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-gray-900">
                        {tool.title}{' '}
                        <code className="ml-1 rounded bg-gray-100 px-1.5 py-0.5 font-mono text-xs font-normal text-gray-600">
                          {tool.name}
                        </code>
                      </p>
                      <p className="mt-0.5 text-sm text-gray-500">
                        {tool.description}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${
                        tool.readOnly
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {tool.readOnly ? 'Read only' : 'Can make changes'}
                    </span>
                  </li>
                ))}
              </ul>
            </details>
          )
        })}
      </div>
    </SectionCard>
  )
}
