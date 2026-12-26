import { describe, expect, it } from 'vitest'

import { CopilotDocV1 } from '../../models/copilot.schema'
import type { Operation } from '../../models/operation'
import { aggregateOperationSetOperators, formatAggregatedOperatorGroupTitle } from './OperationSetViewer'

function operationOf(id: number, title: string, ...groups: CopilotDocV1.Group[]): Operation {
  return {
    id,
    parsedContent: { doc: { title }, stageName: '1-7', minimumRequired: 'v4.0.0', groups },
  } as Operation
}

function group(name: string, ...members: string[]): CopilotDocV1.Group {
  return { name, opers: members.map((name) => ({ name })) }
}

function aggregate(...operations: Operation[]) {
  const { groups, groupNameFingerprintCounts } = aggregateOperationSetOperators(operations)
  const titles = groups.map(({ titleSegments }) =>
    formatAggregatedOperatorGroupTitle(titleSegments, groupNameFingerprintCounts),
  )
  return { groups, counts: groupNameFingerprintCounts, titles }
}

describe('作业集的干员组标题', () => {
  it('跨作业复用同一清单时忽略成员顺序，保留来源但只显示组名', () => {
    const { groups, counts, titles } = aggregate(
      operationOf(1, 'SR-5', group('奶', 'A', 'B'), group('快活', 'C')),
      operationOf(2, 'SR-7', group('奶', 'B', 'A')),
    )

    expect(groups[0].titleSegments).toEqual([
      { groupName: '奶', operationTitle: 'SR-5' },
      { groupName: '奶', operationTitle: 'SR-7' },
    ])
    expect(counts).toEqual(
      new Map([
        ['奶', 1],
        ['快活', 1],
      ]),
    )
    expect(titles).toEqual(['奶', '快活'])
  })

  it('同名组按不同清单计数并分卡，复用的组列出全部来源', () => {
    const { counts, titles } = aggregate(
      operationOf(1, 'SR-5', group('奶', 'A')),
      operationOf(2, 'SR-7', group('奶', 'A')),
      operationOf(3, 'EX-1', group('奶', 'B')),
    )

    expect(counts.get('奶')).toBe(2)
    expect(titles).toEqual(['奶【SR-5】【SR-7】', '奶【EX-1】'])
  })

  it('同一卡片中只给重名的组名附加作业标题', () => {
    const { titles } = aggregate(
      operationOf(1, 'SR-5', group('奶', 'A')),
      operationOf(2, 'SR-7', group('治疗', 'A')),
      operationOf(3, 'EX-1', group('治疗', 'B')),
    )

    expect(titles).toEqual(['奶 | 治疗【SR-7】', '治疗【EX-1】'])
  })

  it('不同作业的标题文本相同时只写一次', () => {
    const { titles } = aggregate(
      operationOf(1, '挂机', group('奶', 'A')),
      operationOf(2, '挂机', group('奶', 'A')),
      operationOf(3, 'EX-1', group('奶', 'B')),
    )

    expect(titles).toEqual(['奶【挂机】', '奶【EX-1】'])
  })

  it('空干员组不产生卡片也不计入组名次数', () => {
    const { groups, counts } = aggregate(operationOf(1, 'SR-5', group('奶'), { name: '治疗' }))
    expect(groups).toHaveLength(0)
    expect(counts.size).toBe(0)
  })
})
