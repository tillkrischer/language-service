import { LocationLink, Position } from 'vscode-languageserver-types'

import { ExpressionLink } from '../language/types.js'
import { getStepMatchContext } from './helpers.js'

export function getStepDefinitionLocationLinks(
  gherkinSource: string,
  position: Position,
  expressionLinks: readonly ExpressionLink[]
): LocationLink[] {
  const stepMatchContext = getStepMatchContext(gherkinSource, position)
  if (!stepMatchContext) return []

  const locationLinks: LocationLink[] = []
  for (const expressionLink of expressionLinks) {
    if (stepMatchContext.matchTexts.some((stepText) => expressionLink.expression.match(stepText))) {
      const locationLink: LocationLink = {
        ...expressionLink.locationLink,
        originSelectionRange: stepMatchContext.range,
      }
      locationLinks.push(locationLink)
    }
  }

  return locationLinks
}
