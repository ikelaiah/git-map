window.gitPractice = {
  answer(exercise, step, choiceIndex) {
    const choice = exercise.steps[step]?.choices?.[choiceIndex];
    if (!choice) return null;
    return {
      step: choice.correct ? step + 1 : step,
      feedback: choice.feedback,
      command: choice.correct ? choice.id : null
    };
  },

  // Compare against the sandbox when practice started so undo works naturally.
  branchProgress(start, current) {
    const mainHead = graph => graph.branches.find(branch => branch.name === "main").head;
    if (mainHead(start) !== mainHead(current)) {
      return { step: 0, feedback: "Main moved. Undo the change or start over from this graph." };
    }
    const fresh = current.branches.filter(branch => !start.branches.some(old => old.name === branch.name));
    const feature = fresh.find(branch => branch.name === current.currentBranch) || fresh.at(-1);
    if (!feature) return { step: 0, feedback: "" };

    const base = current.commits.find(commit => commit.id === feature.base);
    if (base?.branch !== "main") {
      return { step: 0, feedback: "That branch starts elsewhere. Select a commit on main and try another name." };
    }
    const committed = current.commits.some(commit =>
      commit.branch === feature.name && commit.type === "commit" && commit.parents.includes(feature.base)
    );
    if (!committed) {
      if (current.currentBranch !== feature.name) {
        return { step: 1, switchTo: feature.name, feedback: `Return to ${feature.name} before committing.` };
      }
      return { step: 1, feedback: `You are on ${feature.name}. New commits will go there.` };
    }
    if (current.currentBranch !== "main") {
      return { step: 2, switchTo: "main", feedback: `Your new commit belongs to ${feature.name}. Main has stayed in place.` };
    }
    return { step: 3, feedback: `Back on main. Your work is still on ${feature.name}.` };
  }
};
