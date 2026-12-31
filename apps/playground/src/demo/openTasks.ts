/**
 * Demo data source behind the `gen-table` scenario. Filter, sort and paging run
 * here, in the host: the block only reports which control was pressed.
 */
import type { DataTablePayload } from '@convui/ui'

type OpenTask = { task: string; due: string; status: 'Ready' | 'In review' | 'Pending' }

const OPEN_TASKS: readonly OpenTask[] = [
  { task: 'API review', due: 'Jan 04', status: 'Ready' },
  { task: 'Design QA', due: 'Jan 07', status: 'In review' },
  { task: 'Release notes', due: 'Jan 12', status: 'Pending' },
  { task: 'Token audit', due: 'Jan 13', status: 'Ready' },
  { task: 'Copy review', due: 'Jan 14', status: 'In review' },
  { task: 'Onboarding email', due: 'Jan 15', status: 'Pending' },
  { task: 'Usage report', due: 'Jan 18', status: 'Ready' },
  { task: 'Contrast check', due: 'Jan 19', status: 'In review' },
  { task: 'Changelog', due: 'Jan 20', status: 'Pending' },
  { task: 'Support macros', due: 'Jan 21', status: 'Ready' },
  { task: 'Load test', due: 'Jan 22', status: 'In review' },
  { task: 'Launch review', due: 'Jan 25', status: 'Pending' },
]

const PAGE_SIZE = 3
const STATUSES = [undefined, 'Ready', 'In review', 'Pending'] as const

export const OPEN_TASKS_TITLE = 'Open tasks'

export type OpenTasksQuery = {
  page: number
  status: (typeof STATUSES)[number]
  latestFirst: boolean
}

export const INITIAL_TASKS_QUERY: OpenTasksQuery = {
  page: 1,
  status: undefined,
  latestFirst: false,
}

export function nextTasksQuery(
  query: OpenTasksQuery,
  intent: 'filter' | 'sort' | 'next',
): OpenTasksQuery {
  switch (intent) {
    case 'filter': {
      const next = STATUSES[(STATUSES.indexOf(query.status) + 1) % STATUSES.length]
      return { ...query, page: 1, status: next }
    }
    case 'sort':
      return { ...query, page: 1, latestFirst: !query.latestFirst }
    case 'next':
      return { ...query, page: query.page + 1 }
  }
}

export function describeTasksQuery(query: OpenTasksQuery): string {
  const status = query.status ?? 'All statuses'
  const order = query.latestFirst ? 'latest due first' : 'earliest due first'
  return `${status}, ${order}, page ${query.page}.`
}

export function queryOpenTasks(query: OpenTasksQuery): DataTablePayload {
  const matches = OPEN_TASKS.filter((task) => !query.status || task.status === query.status)
  if (query.latestFirst) matches.reverse()
  const pages = Math.ceil(matches.length / PAGE_SIZE)
  const start = (query.page - 1) * PAGE_SIZE
  const visible = matches.slice(start, start + PAGE_SIZE)
  return {
    title: OPEN_TASKS_TITLE,
    resultSummary: `${visible.length} of ${matches.length} results`,
    columns: ['Task', 'Due', 'Status'],
    rows: visible.map((task) => [task.task, task.due, task.status]),
    pageLabel: `Page ${query.page} of ${pages}`,
    hasNext: query.page < pages,
    filterLabel: 'Filter',
    sortLabel: 'Sort',
    statusTokens: { Ready: 'success', 'In review': 'warning', Pending: 'muted' },
  }
}
