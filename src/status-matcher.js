window.statusMatchesFromText = function (text) {
  const { statusDetectors, statusScenarios } = window.gitMapData;
  const matches = statusDetectors
    .filter((detector) => detector.pattern.test(text))
    .map((detector) => ({
      detector,
      scenario: statusScenarios.find((scenario) => scenario.id === detector.scenarioId)
    }))
    .filter((match) => match.scenario)
    .sort((a, b) => b.detector.priority - a.detector.priority);
  const seen = new Set();
  return matches.filter((match) => {
    if (seen.has(match.scenario.id)) {
      return false;
    }
    seen.add(match.scenario.id);
    return true;
  });
};
