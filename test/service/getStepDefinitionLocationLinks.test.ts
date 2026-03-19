import {
  CucumberExpression,
  ExpressionFactory,
  ParameterType,
  ParameterTypeRegistry,
} from '@cucumber/cucumber-expressions'
import assert from 'assert'
import { LocationLink, Range } from 'vscode-languageserver-types'

import { ExpressionLink } from '../../src/language/types.js'
import { getStepDefinitionLocationLinks } from '../../src/service/getStepDefinitionLocationLinks.js'

describe('getStepDefinitionLocationLinks', () => {
  it('finds a matched step definition', () => {
    const expression = new CucumberExpression('some cukes/apples', new ParameterTypeRegistry())
    const gherkinSource = `Feature: Hello
      Scenario: World
        Given some cukes
    `

    const targetUri = 'file://path/to/some/file.ts'
    // The range of the Cucumber/Regular Expression
    const targetRange: Range = Range.create(10, 10, 10, 27)
    const expressionLinks: ExpressionLink[] = [
      {
        expression,
        locationLink: {
          targetUri,
          targetRange,
          targetSelectionRange: targetRange,
        },
      },
    ]
    // The cursor is between the c and the u
    const links = getStepDefinitionLocationLinks(
      gherkinSource,
      { line: 2, character: 20 },
      expressionLinks
    )

    // The range of the Gherkin step text
    const originSelectionRange = {
      start: {
        line: 2,
        character: 14,
      },
      end: {
        line: 2,
        character: 24,
      },
    }

    const expectedLinks: LocationLink[] = [
      {
        originSelectionRange,
        targetRange: targetRange,
        targetSelectionRange: targetRange,
        targetUri,
      },
    ]

    assert.deepStrictEqual(links, expectedLinks)
  })

  it('finds a matched step definition for a scenario outline custom parameter type', () => {
    const registry = new ParameterTypeRegistry()
    registry.defineParameterType(
      new ParameterType(
        'day',
        ['Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday'],
        String,
        (s) => s,
        true,
        false
      )
    )
    const expression = new ExpressionFactory(registry).createExpression('today is {day}')
    const gherkinSource = `Feature: Hello
      Scenario Outline: World
        Given today is <day>

        Examples:
          | day    |
          | Friday |
    `

    const links = getStepDefinitionLocationLinks(gherkinSource, { line: 2, character: 22 }, [
      makeExpressionLink(expression),
    ])

    assert.deepStrictEqual(links, [makeExpectedLink(14, 28)])
  })

  it('finds a matched step definition for any matching scenario outline row', () => {
    const expression = new CucumberExpression(
      'there are {int} cucumbers',
      new ParameterTypeRegistry()
    )
    const gherkinSource = `Feature: Hello
      Scenario Outline: World
        Given there are <count> cucumbers

        Examples:
          | count |
          | many  |
          | 42    |
    `

    const links = getStepDefinitionLocationLinks(gherkinSource, { line: 2, character: 24 }, [
      makeExpressionLink(expression),
    ])

    assert.deepStrictEqual(links, [makeExpectedLink(14, 41)])
  })

  it('returns no links for a scenario outline without matching example rows', () => {
    const expression = new CucumberExpression(
      'there are {int} cucumbers',
      new ParameterTypeRegistry()
    )
    const gherkinSource = `Feature: Hello
      Scenario Outline: World
        Given there are <count> cucumbers

        Examples:
          | count |
          | many  |
    `

    const links = getStepDefinitionLocationLinks(gherkinSource, { line: 2, character: 24 }, [
      makeExpressionLink(expression),
    ])

    assert.deepStrictEqual(links, [])
  })
})

function makeExpressionLink(expression: ExpressionLink['expression']): ExpressionLink {
  const targetRange: Range = Range.create(10, 10, 10, 27)

  return {
    expression,
    locationLink: {
      targetUri: 'file://path/to/some/file.ts',
      targetRange,
      targetSelectionRange: targetRange,
    },
  }
}

function makeExpectedLink(startCharacter = 14, endCharacter = 24): LocationLink {
  const targetRange: Range = Range.create(10, 10, 10, 27)

  return {
    originSelectionRange: {
      start: {
        line: 2,
        character: startCharacter,
      },
      end: {
        line: 2,
        character: endCharacter,
      },
    },
    targetRange,
    targetSelectionRange: targetRange,
    targetUri: 'file://path/to/some/file.ts',
  }
}
