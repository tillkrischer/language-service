import { walkGherkinDocument } from '@cucumber/gherkin-utils'
import * as messages from '@cucumber/messages'
import { Position, Range } from 'vscode-languageserver-types'

import { parseGherkinDocument } from '../gherkin/parseGherkinDocument.js'
import { CONTAINS_PARAMETERS } from './constants.js'

export type StepRange = {
  stepKeyword: string
  stepText: string
  range: Range
}

export type StepMatchContext = StepRange & {
  matchTexts: readonly string[]
}

export function getStepRange(gherkinSource: string, position: Position): StepRange | undefined {
  const stepMatchContext = getStepMatchContext(gherkinSource, position)
  if (!stepMatchContext) {
    return undefined
  }

  const { stepKeyword, stepText, range } = stepMatchContext

  return {
    stepKeyword,
    stepText,
    range,
  }
}

export function getStepMatchContext(
  gherkinSource: string,
  position: Position
): StepMatchContext | undefined {
  const { gherkinDocument } = parseGherkinDocument(gherkinSource)
  if (!gherkinDocument) {
    return undefined
  }

  let inScenarioOutline = false
  let examples: readonly messages.Examples[] = []
  let stepMatchContext: StepMatchContext | undefined = undefined

  walkGherkinDocument(gherkinDocument, undefined, {
    scenario(scenario) {
      inScenarioOutline = (scenario.examples || []).length > 0
      examples = inScenarioOutline ? scenario.examples : []
    },
    step(step) {
      if (step.location.line === position.line + 1 && step.location.column !== undefined) {
        const stepText = step.text
        const stepKeyword = step.keyword
        const startCharacter = step.location.column + step.keyword.length - 1
        const endCharacter = startCharacter + stepText.length
        const range = Range.create(position.line, startCharacter, position.line, endCharacter)

        stepMatchContext = {
          stepKeyword,
          stepText,
          range,
          matchTexts: inScenarioOutline ? getStepTextsToMatch(step.text, examples) : [step.text],
        }
      }
    },
  })

  return stepMatchContext
}

export function getStepTextsToMatch(
  stepText: string,
  examples: readonly messages.Examples[]
): readonly string[] {
  if (!CONTAINS_PARAMETERS.test(stepText)) {
    return [stepText]
  }

  const interpolatedStepTexts = new Set<string>()

  for (const example of examples) {
    if (!example.tableHeader) {
      continue
    }

    for (const row of example.tableBody) {
      interpolatedStepTexts.add(interpolate(stepText, example.tableHeader.cells, row.cells))
    }
  }

  return interpolatedStepTexts.size > 0 ? [...interpolatedStepTexts] : [stepText]
}

export function interpolate(
  name: string,
  variableCells: readonly messages.TableCell[],
  valueCells: readonly messages.TableCell[]
): string {
  variableCells.forEach((variableCell, n) => {
    const valueCell = valueCells[n]
    if (!valueCell) {
      return
    }

    const valuePattern = '<' + variableCell.value + '>'
    const escapedPattern = valuePattern.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')
    const regexp = new RegExp(escapedPattern, 'g')
    const replacement = valueCell.value.replace(new RegExp('\\$', 'g'), '$$$$')
    name = name.replace(regexp, replacement)
  })

  return name
}
