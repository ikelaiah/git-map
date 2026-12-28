window.panicData = (() => {
  const recoveries = [
    {
      id: "panic-wrong-branch-local",
      group: "Local commits",
      title: "I committed to the wrong branch (not pushed yet)",
      reversibility: "caution",
      diagnosis: "Only move a single unpublished, non-merge commit with one parent. Stop if you have unfinished work. Save it separately before starting. Stop on any error or conflict.",
      commands: [
        { command: "git status", note: "Continue only on the wrong branch with a clean working tree, no staged changes and no operation in progress." },
        { command: "git log --oneline -5", note: "Confirm the commit is the most recent one on the wrong branch." },
        { command: "git branch <backup-branch>", note: "Keep a temporary reference to the original commit. Use a new branch name." },
        { command: "git reset --soft HEAD~1", note: "Undo the commit but keep its changes staged in the index." },
        { command: "git stash push -m \"move wrong-branch commit\"", note: "Save the working tree and index so you can switch branches cleanly." },
        { command: "git switch <correct-branch>", note: "Move to the branch the commit was meant for." },
        { command: "git stash pop --index", note: "Restore the working tree and ask Git to restore the saved staging/index state too. Plain git stash pop restores worktree changes but does not guarantee that they remain staged." },
        { command: "git diff --staged", note: "Stop unless the staged changes exactly match the intended commit." },
        { command: "git commit -m \"<your message>\"", note: "Re-commit on the correct branch." },
        { command: "git show --stat HEAD", note: "Verify the intended files and branch before sharing." }
      ],
      whyItWorks: "git reset --soft moves the branch tip back one commit while keeping the snapshot staged. A stash records both the working tree and index. The --index option asks Git to reinstate that index snapshot; if it conflicts, resolve and stage the result before committing.",
      avoidNextTime: "Run git status before committing to confirm which branch you are on."
    },
    {
      id: "panic-commit-on-main",
      group: "Local commits",
      title: "I committed to main by accident (not pushed yet)",
      reversibility: "caution",
      diagnosis: "Only use this for unpublished commits at the tip of main. Save any unfinished work first. Stop if a command fails or you are unsure where main should point.",
      commands: [
        { command: "git status", note: "Continue only on main with a clean working tree and no operation in progress." },
        { command: "git log --oneline --decorate", note: "Find the last good commit before all the accidental commits. Use its ID for <main-original-sha>." },
        { command: "git switch -c <feature-branch>", note: "Use a new branch name. Stop if Git cannot create it." },
        { command: "git branch -v", note: "Check that the star marks your new branch and that it points to the same commit as main." },
        { command: "git branch -f main <main-original-sha>", note: "Move local main back to the verified commit. Stay on the feature branch." },
        { command: "git log --oneline --decorate", note: "Check that your feature branch has the accidental commits and main marks the last good commit." }
      ],
      whyItWorks: "Both branches initially point to the same commit. Moving only the main label leaves your commits on the new branch and keeps the index and working files intact.",
      avoidNextTime: "Create a feature branch before editing and check the branch name before committing."
    },
    {
      id: "panic-commit-mistake-local",
      group: "Local commits",
      title: "I included an unwanted file in my last local commit",
      reversibility: "caution",
      diagnosis: "Use this for an unpublished commit with one parent. For a first commit, a merge, or an exposed secret, stop and get specific guidance.",
      commands: [
        { command: "git status", note: "Stop if anything is already staged or another Git operation is in progress." },
        { command: "git restore --source=HEAD~1 --staged -- <unwanted-file>", note: "Put the previous version in the staging area. A newly added file becomes untracked after the amend." },
        { command: "git diff --staged", note: "Continue only if the staged change reverses exactly what you want to remove." },
        { command: "git commit --amend --no-edit", note: "Replace the last commit and keep its message." },
        { command: "git status", note: "Your local file remains on disk. Check for untracked or unstaged changes before staging again." }
      ],
      whyItWorks: "HEAD~1 names the previous commit. Restoring only the staging area changes the snapshot used by amend while leaving your working file alone.",
      avoidNextTime: "Review git diff --staged before committing."
    },
    {
      id: "panic-forgotten-file",
      group: "Local commits",
      title: "I forgot a file in my last local commit",
      reversibility: "caution",
      diagnosis: "Only amend an unpublished commit. Anything already staged will also be included.",
      commands: [
        { command: "git status", note: "Stop if unrelated work is staged or another Git operation is in progress." },
        { command: "git add -- <forgotten-file>", note: "Stage the file you meant to include." },
        { command: "git diff --staged", note: "Continue only if everything shown belongs in the commit." },
        { command: "git commit --amend --no-edit", note: "Replace the last commit and keep its message." },
        { command: "git show --stat HEAD", note: "Verify the file is included." }
      ],
      whyItWorks: "Amending replaces the last commit with the snapshot in the staging area.",
      avoidNextTime: "Check git status for unstaged and untracked files before committing."
    },
    {
      id: "panic-commit-message",
      group: "Local commits",
      title: "I wrote the wrong message on my last local commit",
      reversibility: "caution",
      diagnosis: "Only change the message if you have not pushed the commit.",
      commands: [
        { command: "git status", note: "Stop if another Git operation is in progress." },
        { command: "git commit --amend --only", note: "Edit the message in your editor, then save and close it." },
        { command: "git log -1", note: "Check the new message." }
      ],
      whyItWorks: "With no file paths, --only keeps staged changes out of the replacement commit. The new message changes the commit ID.",
      avoidNextTime: "Read the message once before saving it."
    },
    {
      id: "panic-reset-hard-lost-edits",
      group: "Lost work",
      title: "I ran git reset --hard and lost my edits",
      reversibility: "danger",
      diagnosis: "git reset --hard discards uncommitted edits. For uncommitted edits, check editor history and backups first. Previously staged content may survive as Git objects. The reflog steps below only help with committed work. Act quickly because reflog entries are temporary.",
      commands: [
        { command: "git reflog", note: "Look for a recent entry that mentions HEAD@{n}: commit or HEAD@{n}: ... before the reset." },
        { command: "git switch -c rescue <reflog-sha>", note: "Create a rescue branch at the commit you want back." },
        { command: "git log --oneline rescue", note: "Confirm the work is on the rescue branch." },
        { command: "git switch <your-branch>", note: "Return to your original branch." },
        { command: "git merge rescue", note: "Bring the rescued commits back into your working branch." }
      ],
      whyItWorks: "Reflog records recent positions of HEAD and branch refs, so a reset can leave a committed snapshot discoverable for a while. Retention and garbage collection depend on repository configuration and reachability. Create a rescue branch immediately once you find the commit.",
      avoidNextTime: "Commit early and often, even with throwaway messages. Stash unfinished changes before a reset and verify the stash contains your work."
    },
    {
      id: "panic-detached-head",
      group: "Interrupted operations",
      title: "Git says I am in 'detached HEAD' state",
      reversibility: "caution",
      diagnosis: "You checked out a commit, tag, or remote-tracking branch directly instead of a branch. Any commits you make here are not attached to a branch name and can be lost if you switch away without saving them.",
      commands: [
        { command: "git status", note: "Git tells you what you are detached at and warns about unsaved commits." },
        { command: "git switch -c <new-branch>", note: "If you made commits or want to keep working here, create a branch so the work is reachable." },
        { command: "git switch <existing-branch>", note: "If you did not make commits and just want to leave, switch back to a normal branch." }
      ],
      whyItWorks: "Detached HEAD means HEAD points straight at a commit, not at a branch that points at a commit. Creating a branch attaches a name to your current position so the commits stop being orphaned.",
      avoidNextTime: "Use git switch <branch> instead of git checkout <sha> when you want to move to a branch. If you need to inspect an old commit, do it from a real branch and use git log or git show."
    },
    {
      id: "panic-push-rejected",
      group: "Pushes and shared history",
      title: "My push was rejected (non-fast-forward)",
      reversibility: "caution",
      diagnosis: "Someone pushed to the same branch after you last pulled. Your local branch is behind the remote, so the remote refuses your push to protect their work. You need to integrate their commits before pushing yours.",
      commands: [
        { command: "git fetch", note: "Download the remote commits without changing your files." },
        { command: "git status", note: "Confirm the branch is now reported as diverged or behind." },
        { heading: "Choose one integration approach — do not run both." },
        { command: "git pull --rebase", note: "Option A: replay your unpushed local commits on top of the remote commits for a linear history." },
        { command: "git pull --no-rebase", note: "Option B: merge the remote commits into your branch when your project expects merge commits." },
        { command: "git push", note: "Push again once the histories are aligned." }
      ],
      whyItWorks: "Git refuses non-fast-forward pushes by default because they would erase commits the remote already has. Pulling first brings those commits into your branch; once your branch contains all of them plus yours, the push fast-forwards cleanly.",
      avoidNextTime: "Run git pull before starting work, and again before pushing if you have been working a while. The Situation Solver on the main page can walk through the diverged-pull decision."
    },
    {
      id: "panic-merge-conflict-abort",
      group: "Interrupted operations",
      title: "I am stuck in a merge conflict and want out",
      reversibility: "caution",
      diagnosis: "A merge or rebase started, conflicts appeared, and you do not want to resolve them right now. Abort the operation named by git status. These commands return the operation to its pre-start state, but Git may not be able to reconstruct unrelated uncommitted work that was present before it began.",
      commands: [
        { command: "git status", note: "Confirm whether you are mid-merge or mid-rebase. The output names which one." },
        { heading: "Run exactly one abort command, based on git status." },
        { command: "git merge --abort", note: "Use this only if git status says you are merging." },
        { command: "git rebase --abort", note: "Use this only if git status says you are rebasing." },
        { command: "git status", note: "Verify the working tree is clean and you are back on your original branch." }
      ],
      whyItWorks: "Git records the state needed to stop a merge or rebase and return the branch tip to where the operation started. The conflict result is discarded. This is most predictable when you began with a clean working tree, so save unrelated work before starting integrations.",
      avoidNextTime: "Before merging or rebasing, commit or stash your in-progress work so a possible conflict only involves the branches, not your uncommitted edits."
    },
    {
      id: "panic-lost-stash",
      group: "Lost work",
      title: "I cannot find work I stashed",
      reversibility: "danger",
      diagnosis: "Stashes have short names like stash@{0} and they shift when you add new ones. If you popped or dropped a stash, it is removed from the list. The recovery window is temporary and recovery is not guaranteed, so investigate immediately.",
      commands: [
        { command: "git stash list", note: "Check whether the stash is still in the list under a different index." },
        { command: "git fsck --no-reflogs", note: "If the stash was dropped, look for dangling commit lines. A dropped stash may still be there." },
        { command: "git show <dangling-sha>", note: "Inspect a candidate commit to see if it is the stash you want." },
        { command: "git stash apply <dangling-sha>", note: "Apply the dangling stash commit back into your workspace." }
      ],
      whyItWorks: "A stash is represented by Git objects behind a stash ref. Dropping it removes that ref; unreachable objects can remain until reflog expiry and garbage collection, which vary by configuration. fsck can expose candidates while they still exist, but save a recovered result under a named branch or stash immediately.",
      avoidNextTime: "Prefer git stash push -m \"<message>\" so each stash has a description. Apply stashes with git stash apply (not pop) until you are sure the result is correct, then drop them deliberately."
    },
    {
      id: "panic-deleted-branch",
      group: "Lost work",
      title: "I deleted a branch that had unmerged commits",
      reversibility: "caution",
      diagnosis: "Deleting a branch removes its name, not necessarily its commits. A recent reflog may still identify its former tip, but reflog entries and unreachable objects are temporary. Recover it as soon as possible.",
      commands: [
        { command: "git reflog", note: "Find the entry where the deleted branch's tip last lived (often labelled checkout: moving from <branch>)." },
        { command: "git branch <branch-name> <reflog-sha>", note: "Recreate the branch pointing at the recovered commit." },
        { command: "git log --oneline <branch-name>", note: "Confirm the history is back." }
      ],
      whyItWorks: "A branch is a movable label pointing at a commit. Removing that label can leave the commit reachable through recent reflog information. Once you recreate a named branch at the intended commit, it is protected from ordinary unreachable-object cleanup again.",
      avoidNextTime: "Use git branch -d (lowercase) which refuses to delete unmerged branches. Reserve -D (uppercase) for branches you are sure are safe to drop."
    },
    {
      id: "panic-force-push-overwrote",
      group: "Pushes and shared history",
      title: "I force-pushed and overwrote someone else's commits",
      reversibility: "danger",
      diagnosis: "Stop making destructive changes. Your force push replaced the remote branch tip and may have dropped commits that are not in your clone. Recovery needs a clone that still has the missing commits and a deliberate plan to integrate them with the current remote history.",
      commands: [
        { command: "git fetch origin", note: "First, inspect the current remote without overwriting anything else." },
        { command: "git log --oneline --graph --decorate --all", note: "Compare the current origin/<branch> history with the history available in local clones." },
        { heading: "On a clone that still contains the missing commits:" },
        { command: "git reflog", note: "Locate the missing commit SHA, then verify it with git show <lost-sha>." },
        { command: "git branch rescue/lost-work <lost-sha>", note: "Create a named rescue branch immediately so the missing commits are preserved." },
        { command: "git push origin rescue/lost-work", note: "If useful, publish the rescue branch separately. This does not change the shared branch." },
        { command: "git log --left-right --graph origin/<branch>...rescue/lost-work", note: "Compare the rescued history with the current remote before choosing an integration." },
        { command: "git cherry-pick <lost-sha>", note: "One possible integration: copy a specific missing commit onto a prepared branch. A merge can be appropriate when whole histories should be joined; choose deliberately with the team." },
        { heading: "Only if a coordinated shared-branch rewrite is truly required:" },
        { command: "git push --force-with-lease origin <branch>", note: "Force-with-lease checks that the remote tip is still what you expect, but it does not combine histories. Do this only after the missing work has been preserved and the team has agreed." }
      ],
      whyItWorks: "A force push rewrites the remote branch ref; it does not merge the old and new histories. Another clone may still retain the missing commits in its local history or reflog. Naming them on a rescue branch prevents accidental loss, then lets the team compare and deliberately merge or cherry-pick the work before considering any shared-branch rewrite.",
      avoidNextTime: "Use git push --force-with-lease instead of --force; it refuses the push if the remote tip is not what you expected, catching cases where someone else has pushed since your last fetch. Avoid force-pushing shared branches at all when possible."
    },
    ...["secret", "large file"].flatMap((kind) => {
      const secret = kind === "secret";
      const id = secret ? "secret" : "large-file";
      const avoidNextTime = secret
        ? "Use a secret manager and ignore local credential files before staging."
        : "Use Git LFS or an artifact store for large files.";
      return [
        {
          id: `panic-${id}-local`,
          group: "Local commits",
          title: `I added a ${kind} in an unpublished commit`,
          reversibility: "caution",
          diagnosis: (secret ? "Rotate the credential if exposure is possible. " : "") +
            "Do not push. This fix only applies to a new file first added in the latest commit, with one parent and other changes to keep. For older, renamed or previously tracked files, stop and get help reviewing history.",
          commands: [
            { command: "git status", note: "Stop unless your working tree and index are clean and no operation is in progress." },
            { command: "git log -1 --format=%H", note: "Note the latest commit ID." },
            { command: "git log --all --full-history --format=%H -- <file>", note: "Stop unless the only result is that latest ID. Earlier history requires a separate cleanup." },
            { command: "git rm --cached -- <file>", note: "Keep the local file. Add its path to .gitignore before staging anything else." },
            { command: "git diff --cached --name-status", note: "Continue only if the sole change is deletion of that file from the index." },
            { command: "git commit --amend --no-edit", note: "Replace the unpublished commit. Stop if Git reports an empty commit." },
            { command: "git log --full-history --oneline HEAD -- <file>", note: "Expect no output. Check other refs and previous filenames separately before sharing." }
          ],
          whyItWorks: "Amending changes only the tip. It cannot erase a file introduced earlier or remove copies on other branches.",
          avoidNextTime
        },
        {
          id: `panic-${id}-pushed`,
          group: "Pushes and shared history",
          title: `I pushed a ${kind}`,
          reversibility: "danger",
          diagnosis: secret
            ? "Revoke and rotate the credential immediately with its provider. Notify your security contact, review access logs and pause pushes. Removing a file does not revoke a secret."
            : "Pause pushes and coordinate with the repository owner. Decide whether to migrate the file to Git LFS or remove it from shared history.",
          commands: [
            { heading: "After coordinating with the repository owner, inspect the affected history." },
            { command: "git fetch --all --tags", note: "Update local references to shared branches and tags." },
            { command: "git log --all --full-history --oneline -- <file>", note: "Identify affected commits and check previous paths too. Have the owner plan and verify any history rewrite with collaborators and the hosting provider." }
          ],
          whyItWorks: "Inspection leaves shared history intact. A coordinated rewrite can remove tracked copies, but existing clones and caches can still contain the file.",
          avoidNextTime
        }
      ];
    })
  ];

  const tree = {
    rootQuestion: "What did you do?",
    rootOptions: [
      {
        id: "committed",
        label: "Committed something",
        nextQuestion: "Have you pushed it yet?",
        options: [
          {
            id: "committed/local",
            label: "No, only local",
            nextQuestion: "What is wrong with the commit?",
            options: [
              {
                id: "branch", label: "Wrong branch", nextQuestion: "Where did you commit?",
                options: [
                  { id: "main", label: "On main by accident", recoveryId: "panic-commit-on-main" },
                  { id: "other", label: "On another wrong branch", recoveryId: "panic-wrong-branch-local" }
                ]
              },
              {
                id: "files", label: "Wrong or missing file", nextQuestion: "What happened?",
                options: [
                  { id: "secret", label: "I added a secret", recoveryId: "panic-secret-local" },
                  { id: "large", label: "I added a large file", recoveryId: "panic-large-file-local" },
                  { id: "mistake", label: "I included another unwanted file", recoveryId: "panic-commit-mistake-local" },
                  { id: "forgotten", label: "I forgot a file", recoveryId: "panic-forgotten-file" }
                ]
              },
              { id: "message", label: "The message is wrong", recoveryId: "panic-commit-message" }
            ]
          },
          { id: "committed/rejected", label: "Git rejected my push", recoveryId: "panic-push-rejected" },
          {
            id: "committed/pushed",
            label: "Yes, already pushed",
            nextQuestion: "What is the problem?",
            options: [
              { id: "committed/pushed/secret", label: "I pushed a secret", recoveryId: "panic-secret-pushed" },
              { id: "committed/pushed/large", label: "I pushed a large file", recoveryId: "panic-large-file-pushed" },
              { id: "committed/pushed/force-overwrote", label: "I force-pushed and overwrote a teammate", recoveryId: "panic-force-push-overwrote" }
            ]
          }
        ]
      },
      {
        id: "reset",
        label: "Reset or discarded something",
        nextQuestion: "What disappeared?",
        options: [
          { id: "reset/edits", label: "My uncommitted edits, after git reset --hard", recoveryId: "panic-reset-hard-lost-edits" },
          { id: "reset/branch", label: "A branch I deleted that had unmerged commits", recoveryId: "panic-deleted-branch" },
          { id: "reset/stash", label: "A stash I cannot find", recoveryId: "panic-lost-stash" }
        ]
      },
      {
        id: "stuck",
        label: "I am stuck mid-operation",
        nextQuestion: "What is Git showing?",
        options: [
          { id: "stuck/conflict", label: "Merge or rebase conflict I want to abort", recoveryId: "panic-merge-conflict-abort" },
          { id: "stuck/detached", label: "It says 'detached HEAD'", recoveryId: "panic-detached-head" },
          { id: "stuck/rejected", label: "My push was rejected", recoveryId: "panic-push-rejected" }
        ]
      },
      {
        id: "other",
        label: "Something else",
        recoveryId: null,
        stub: true
      }
    ]
  };

  return { recoveries, tree };
})();
