import { describe, expect, it } from 'vitest'

import { CopilotDocV1 } from '../../models/copilot.schema'
import type { Operation } from '../../models/operation'
import { aggregateOperationSetOperators, formatAggregatedOperatorGroupTitle } from './OperationSetViewer'

function operationOf(
  id: number,
  title: string,
  content: Pick<CopilotDocV1.Operation, 'opers' | 'groups'> = {},
): Operation {
  return {
    id,
    parsedContent: {
      doc: { title },
      stageName: '1-7',
      minimumRequired: 'v4.0.0',
      ...content,
    },
  } as Operation
}

function group(name: string, opers: CopilotDocV1.Operator[]): CopilotDocV1.Group {
  return { name, opers }
}

function operator(name: string): CopilotDocV1.Operator {
  return { name }
}

describe('aggregateOperationSetOperators', () => {
  it('同名同清单的干员组跨作业合并为一张卡片，组名只对应一个干员组', () => {
    const operations = [
      operationOf(1, 'SR-5', {
        groups: [group('奶', [operator('A'), operator('B')])],
      }),
      operationOf(2, 'SR-7', {
        groups: [group('奶', [operator('B'), operator('A')])],
      }),
    ]

    const { groups, groupNameFingerprintCounts } = aggregateOperationSetOperators(operations)

    expect(groups).toHaveLength(1)
    expect(groups[0].titleSegments).toEqual([
      { groupName: '奶', operationTitle: 'SR-5' },
      { groupName: '奶', operationTitle: 'SR-7' },
    ])
    expect(groupNameFingerprintCounts.get('奶')).toBe(1)
  })

  it('组名只被一个干员组使用时计数为 1', () => {
    const operations = [
      operationOf(1, 'SR-5', {
        groups: [group('奶', [operator('A')]), group('快活', [operator('B')])],
      }),
      operationOf(2, 'SR-7', {
        groups: [group('奶', [operator('A')])],
      }),
    ]

    const { groupNameFingerprintCounts } = aggregateOperationSetOperators(operations)

    expect(groupNameFingerprintCounts.get('奶')).toBe(1)
    expect(groupNameFingerprintCounts.get('快活')).toBe(1)
  })

  it('不同作业中的同名干员组清单不同时各自成卡片，计数为 2', () => {
    const operations = [
      operationOf(1, 'SR-5', { groups: [group('奶', [operator('A')])] }),
      operationOf(2, 'SR-7', { groups: [group('奶', [operator('B')])] }),
    ]

    const { groups, groupNameFingerprintCounts } = aggregateOperationSetOperators(operations)

    expect(groups).toHaveLength(2)
    expect(groupNameFingerprintCounts.get('奶')).toBe(2)
  })

  it('空干员组不产生卡片也不计入组名次数', () => {
    const operations = [operationOf(1, 'SR-5', { groups: [{ name: '奶', opers: [] }, { name: '治疗' }] })]

    const { groups, groupNameFingerprintCounts } = aggregateOperationSetOperators(operations)

    expect(groups).toHaveLength(0)
    expect(groupNameFingerprintCounts.size).toBe(0)
  })
})

describe('formatAggregatedOperatorGroupTitle', () => {
  it('组名只对应一个干员组时不附加作业标题', () => {
    expect(
      formatAggregatedOperatorGroupTitle(
        [
          { groupName: '奶', operationTitle: 'SR-5' },
          { groupName: '奶', operationTitle: 'SR-7' },
        ],
        new Map([['奶', 1]]),
      ),
    ).toBe('奶')
  })

  it('组名存在重名时附加该卡片的作业标题', () => {
    expect(
      formatAggregatedOperatorGroupTitle(
        [
          { groupName: '奶', operationTitle: 'SR-5' },
          { groupName: '奶', operationTitle: 'SR-7' },
        ],
        new Map([['奶', 2]]),
      ),
    ).toBe('奶【SR-5】【SR-7】')
  })

  it('同一卡片中无重名的组名省略标题、重名的组名保留标题', () => {
    expect(
      formatAggregatedOperatorGroupTitle(
        [
          { groupName: '奶', operationTitle: 'SR-5' },
          { groupName: '治疗', operationTitle: 'SR-7' },
        ],
        new Map([
          ['奶', 1],
          ['治疗', 2],
        ]),
      ),
    ).toBe('奶 | 治疗【SR-7】')
  })

  it('不同作业的标题文本相同时只写一次', () => {
    expect(
      formatAggregatedOperatorGroupTitle(
        [
          { groupName: '奶', operationTitle: '挂机' },
          { groupName: '奶', operationTitle: '挂机' },
        ],
        new Map([['奶', 2]]),
      ),
    ).toBe('奶【挂机】')
  })
})

describe('作业集的干员组标题', () => {
  it('同一干员组跨作业复用时只显示组名', () => {
    const operations = [
      operationOf(1, 'SR-5', {
        groups: [group('奶', [operator('A'), operator('B')]), group('快活', [operator('C')])],
      }),
      operationOf(2, 'SR-7', {
        groups: [group('奶', [operator('A'), operator('B')])],
      }),
    ]

    const { groups, groupNameFingerprintCounts } = aggregateOperationSetOperators(operations)
    const titles = groups.map(({ titleSegments }) =>
      formatAggregatedOperatorGroupTitle(titleSegments, groupNameFingerprintCounts),
    )

    expect(titles).toEqual(['奶', '快活'])
  })

  it('不同作业中的重名干员组清单不同时才显示作业名', () => {
    const operations = [
      operationOf(1, 'SR-5', { groups: [group('奶', [operator('A')])] }),
      operationOf(2, 'SR-7', { groups: [group('奶', [operator('B')])] }),
    ]

    const { groups, groupNameFingerprintCounts } = aggregateOperationSetOperators(operations)
    const titles = groups.map(({ titleSegments }) =>
      formatAggregatedOperatorGroupTitle(titleSegments, groupNameFingerprintCounts),
    )

    expect(titles).toEqual(['奶【SR-5】', '奶【SR-7】'])
  })

  it('同名同清单跨作业复用与另一同名组并存时，复用组仍需标注来源作业', () => {
    const operations = [
      operationOf(1, 'SR-5', { groups: [group('奶', [operator('A')])] }),
      operationOf(2, 'SR-7', { groups: [group('奶', [operator('A')])] }),
      operationOf(3, 'EX-1', { groups: [group('奶', [operator('B')])] }),
    ]

    const { groups, groupNameFingerprintCounts } = aggregateOperationSetOperators(operations)
    const titles = groups.map(({ titleSegments }) =>
      formatAggregatedOperatorGroupTitle(titleSegments, groupNameFingerprintCounts),
    )

    expect(titles).toEqual(['奶【SR-5】【SR-7】', '奶【EX-1】'])
  })
})
