import { describe, expect, test } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { SKILL_FILES } from './skills.generated'
import { parseSkill, SKILLS } from './skills'

const skillsDir = join(import.meta.dir, '../../../../skills')

describe('skills', () => {
  test('the app serves each SKILL.md as it is — run `bun run skills:sync` if not', () => {
    const onDisk = Object.fromEntries(
      readdirSync(skillsDir, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => [
          entry.name,
          readFileSync(join(skillsDir, entry.name, 'SKILL.md'), 'utf8'),
        ]),
    )
    expect(SKILL_FILES).toEqual(onDisk)
  })

  test('every skill has a name matching its folder, and a description', () => {
    for (const [folder, markdown] of Object.entries(SKILL_FILES)) {
      const skill = parseSkill(markdown)
      expect(skill.name).toBe(folder)
      expect(skill.description.length).toBeGreaterThan(20)
      expect(skill.body.length).toBeGreaterThan(100)
    }
    expect(SKILLS.map((s) => s.name)).toContain('flyer-director')
  })
})
