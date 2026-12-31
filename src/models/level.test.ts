import { expect, it } from 'vitest'

import { findLevelByStageName, matchLevelByStageName } from './level'

it('does not fill a blank draft from an unnamed stage, but still resolves both IDs and hard mode', () => {
  const stage = {
    levelId: 'activities/act2autochess/level_act2autochess_m02',
    stageId: 'act2autochess_m02',
    name: '',
    catOne: '活动关卡',
    catTwo: '卫戍协议:盟约',
    catThree: '',
    width: 21,
    height: 19,
  }
  expect(matchLevelByStageName(stage, '')).toBe(false)
  expect(findLevelByStageName([stage], '')).toBeUndefined()
  for (const name of [stage.stageId, stage.levelId, stage.stageId + '#f#']) {
    expect(findLevelByStageName([stage], name)).toBe(stage)
  }
})
