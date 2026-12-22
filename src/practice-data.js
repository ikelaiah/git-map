window.gitPracticeData = [
  {
    title: "Your first commit",
    file: "README.md",
    goal: "You edited README.md in an existing project. Save just that change locally.",
    recap: "Status shows your edits. Add prepares a snapshot. Commit saves it locally. Sharing comes later.",
    steps: [
      {
        question: "Which command lists changed files and shows what is staged?",
        hint: "Look for a read-only overview of your working tree.",
        choices: [
          { id: "add", feedback: "Adding a file stages it. First check what changed." },
          { id: "status", correct: true, feedback: "README.md is modified. Nothing is staged yet." },
          { id: "push", feedback: "Push publishes commits. It cannot list your unsaved changes." }
        ]
      },
      {
        question: "How do you prepare README.md for the next commit?",
        hint: "Move a copy of the edit from the workspace to staging.",
        choices: [
          { id: "add", correct: true, feedback: "README.md is staged. You can review the snapshot with git diff --staged." },
          { id: "commit", feedback: "The staging area has no changes to save yet." },
          { id: "status", feedback: "Status shows the edit but leaves it unstaged." }
        ]
      },
      {
        question: "Which command saves the staged snapshot in local history?",
        hint: "Give this snapshot a short message.",
        choices: [
          { id: "push", feedback: "Push shares existing commits. Your edit is still only staged." },
          { id: "restore-staged", feedback: "That would take README.md out of the snapshot." },
          { id: "commit", correct: true, feedback: "Your change is now in local history. The remote is unchanged." }
        ]
      }
    ]
  },
  {
    title: "Unstage the wrong file",
    file: "notes.txt",
    goal: "README.md and notes.txt are both tracked and staged. Keep both edits, but leave notes.txt out of your next commit.",
    recap: "Unstaging changes the next snapshot while keeping your working file. Review the staged diff before committing.",
    steps: [
      {
        question: "Which command removes only notes.txt from staging?",
        hint: "Look for the option that targets the staging area.",
        choices: [
          { id: "restore", feedback: "Plain restore replaces working edits from the index and can discard newer edits. The staged snapshot stays the same." },
          { id: "commit", feedback: "That would save both staged files, including notes.txt." },
          { id: "restore-staged", correct: true, feedback: "notes.txt still has your edits. Only README.md is staged." }
        ]
      },
      {
        question: "How do you inspect the exact changes you are about to commit?",
        hint: "Compare staging with the last commit, to see what the commit will include.",
        choices: [
          { id: "diff-staged", correct: true, feedback: "The staged diff shows just the README.md edits." },
          { id: "diff", feedback: "Plain diff shows unstaged changes, including the notes you just took out." },
          { id: "add", feedback: "Adding notes.txt would put it back into the next commit." }
        ]
      }
    ]
  },
  {
    title: "Create a feature branch",
    sandbox: true,
    goal: "Use the sandbox below to try a change without moving main. No real repository is touched.",
    recap: "The feature branch keeps your new commit. Switching to main changes your current branch without merging the work.",
    steps: [
      { question: "Select a commit on main and create a new branch.", hint: "Try feature-login in New branch name, then choose Create branch." },
      { question: "Commit a change on your new branch.", hint: "Check Current branch, enter a message and use the Commit button." },
      { question: "Switch back to main without merging.", hint: "Select the main label on the graph or use the switch button here." }
    ]
  }
];
