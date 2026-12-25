# Add shared state

State goes in `src/store/` when two screens read it, or when it must outlive the screen that made it. A screen's own state stays in its folder's `state.ts`.

1. **Make `src/store/<name>.ts`.** Keep the signal private and export what reads and changes it. From `src/store/inbox.ts`:

   ```ts
   const state = signal<Inbox>(EMPTY);

   export function unread(): number {
     return unreadOf(state());
   }

   export function markRead(id: number): void {
     state.update((inbox) => ({ ...inbox, entries: inbox.entries.map((entry) => (entry.id === id ? { ...entry, read: true } : entry)) }));
   }
   ```

   Use `untracked` to read a signal inside a function that writes it.

2. **To keep it across launches**, add a field to the config (`src/store/config/`) and use `config.save` or `config.update`. If it has to be read at launch, add a step to `STARTUP` in `src/app/startup.tsx`.

3. **A store imports only other stores and services** (and the `Route` type from `app/routes`).

4. **Test it** in `tests/store/`.

5. **Check**: `just rules && just check && just test`.
