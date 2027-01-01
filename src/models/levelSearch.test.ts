import { expect, it } from 'vitest'

import { createLevelSearch } from './levelSearch'
import type { Level } from './operation'

function stage(catThree: string, stageId: string, name = '', catTwo = 'Story'): Level {
  return { catThree, stageId, name, catTwo, catOne: 'Main', levelId: stageId, width: 10, height: 10 }
}

const stages = [
  stage('R8-10', 'main_08-11'),
  stage('M8-8', 'main_08-14'),
  stage('JT8-2', 'main_08-16'),
  stage('R8-1', 'main_08-01'),
  stage('H8-1', 'hard_08-01'),
  stage('18-1', 'main_18-01'),
  stage('12-12（标准）', 'main_12-10'),
  stage('H12-1（标准）', 'hard_12-01', '惊霆行动-1', '惊霆无声'),
  stage('H12-1（险地）', 'hard_12-01#s', '惊霆行动-1', '惊霆无声'),
  stage('MT-S-1', 'act42side_s01'),
  stage('MT-S-4', 'act42side_s04'),
  stage('ZT-S-4', 'act29side_s04'),
  stage('MT-S-10', 'act42side_s10'),
]

const search = createLevelSearch(stages)
const labels = (query: string) => search(query).map((level) => level.catThree)

it('finds literal stage codes without fuzzy matches on unrelated stage IDs', () => {
  expect(labels('8-1')).toEqual(['R8-1', 'H8-1', 'R8-10'])
  expect(labels('h12-1')).toEqual(['H12-1（标准）', 'H12-1（险地）'])
  expect(labels('H99-99')).toEqual([])
})

it('retains partial stage-code browsing and ranks exact codes first', () => {
  expect(labels('mt-s')).toEqual(['MT-S-1', 'MT-S-4', 'MT-S-10'])
  expect(labels('MT-S-1')).toEqual(['MT-S-1', 'MT-S-10'])
  const reversed = createLevelSearch([...stages].reverse())
  expect(reversed('MT-S-1').map((level) => level.catThree)).toEqual(['MT-S-1', 'MT-S-10'])
})

it('keeps fuzzy searches for stage titles, categories, and explicit internal IDs', () => {
  expect(labels('惊霆行动')).toContain('H12-1（标准）')
  expect(labels('惊霆无声')).toContain('H12-1（险地）')
  expect(labels('main_08-16')[0]).toBe('JT8-2')
})
