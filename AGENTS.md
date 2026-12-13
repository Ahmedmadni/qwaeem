<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Trial balance AI analysis uses a validated, on-demand server function and the AI Gateway SDK; proposals change only classifications after explicit approval, never balances or identities, to keep financial data safe.
- Validate AI proposals against stable account IDs and the classification catalog, reject stale or split-account targets, and mark applied classifications as inferred for professional review.
- AI analysis sends only account data and fiscal year, excluding company registration identifiers and logos to minimize disclosure.
- Zakat workpaper uses after-zakat income already included in balance-sheet equity exactly once; expense/provision linkage is a reconciliation, not an automatic journal entry, because payments and prior balances can differ.
- Account-type tax/zakat defaults are validated and stored locally per company; apply only to missing fields in existing/imported accounts, skip unknown types and split accounts, and mark results inferred to preserve explicit classifications and balances.
