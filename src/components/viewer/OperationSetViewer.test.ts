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
  it('同名干员组按清单指纹合并并累计组名出现次数', () => {
    const operations = [
      operationOf(1, 'SR-5', {
        groups: [group('奶', [operator('A'), operator('B')])],
      }),
      operationOf(2, 'SR-7', {
        groups: [group('奶', [operator('B'), operator('A')])],
      }),
    ]

    const { groups, groupNameCounts } = aggregateOperationSetOperators(operations)

    expect(groups).toHaveLength(1)
    expect(groups[0].titleSegments).toEqual([
      { groupName: '奶', operationTitle: 'SR-5' },
      { groupName: '奶', operationTitle: 'SR-7' },
    ])
    expect(groupNameCounts.get('奶')).toBe(2)
  })

  it('仅出现在一个作业中的组名计数为 1', () => {
    const operations = [
      operationOf(1, 'SR-5', {
        groups: [group('奶', [operator('A')]), group('快活', [operator('B')])],
      }),
      operationOf(2, 'SR-7', {
        groups: [group('奶', [operator('A')])],
      }),
    ]

    const { groupNameCounts } = aggregateOperationSetOperators(operations)

    expect(groupNameCounts.get('奶')).toBe(2)
    expect(groupNameCounts.get('快活')).toBe(1)
  })

  it('清单不同的同名干员组各自成卡片，同名计数累计', () => {
    const operations = [
      operationOf(1, 'SR-5', { groups: [group('奶', [operator('A')])] }),
      operationOf(2, 'SR-7', { groups: [group('奶', [operator('B')])] }),
    ]

    const { groups, groupNameCounts } = aggregateOperationSetOperators(operations)

    expect(groups).toHaveLength(2)
    expect(groupNameCounts.get('奶')).toBe(2)
  })

  it('空干员组不产生卡片也不计入组名次数', () => {
    const operations = [operationOf(1, 'SR-5', { groups: [{ name: '奶', opers: [] }, { name: '治疗' }] })]

    const { groups, groupNameCounts } = aggregateOperationSetOperators(operations)

    expect(groups).toHaveLength(0)
    expect(groupNameCounts.size).toBe(0)
  })
})

describe('formatAggregatedOperatorGroupTitle', () => {
  it('组名唯一时不附加作业标题', () => {
    expect(
      formatAggregatedOperatorGroupTitle([{ groupName: '奶', operationTitle: 'SR-5' }], new Map([['奶', 1]])),
    ).toBe('奶')
  })

  it('组名跨作业重复时依次附加各作业标题', () => {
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

  it('同一卡片中唯一组名省略标题、非唯一组名保留标题', () => {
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
  it('组名在作业集内唯一时不再标注使用者作业名', () => {
    const operations = [
      operationOf(1, 'SR-5', {
        groups: [group('奶', [operator('A'), operator('B')]), group('快活', [operator('C')])],
      }),
      operationOf(2, 'SR-7', {
        groups: [group('奶', [operator('A'), operator('B')])],
      }),
    ]

    const { groups, groupNameCounts } = aggregateOperationSetOperators(operations)
    const titles = groups.map(({ titleSegments }) => formatAggregatedOperatorGroupTitle(titleSegments, groupNameCounts))

    expect(titles).toEqual(['奶【SR-5】【SR-7】', '快活'])
  })
})
