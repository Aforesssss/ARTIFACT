import {randomUUID} from 'node:crypto';
import {createRequestCache} from './background-work.mjs';
import {runWarmSearch} from './warm-search-service.mjs';
import {applyLibraryDelta} from './library-view-delta.mjs';
const request = createRequestCache();
const states = new WeakMap();

export function libraryView(library, sinceRevision) {
  const revision = library.revision;
  const pending = request(library, revision, () => {
    let state = states.get(library);
    if (!state) {
      state = {tail:Promise.resolve(), view:null};
      states.set(library,state);
    }
    const next = state.tail.then(async () => {
      const previous = state.view, token = randomUUID();
      const {items,delta,duplicates,...metadata} = await runWarmSearch(library,'view',{
        token,previousToken:previous?.token,duplicateKey:previous?.duplicateKey
      });
      const view = {
        token, revision, fromRevision:previous?.revision, delta,
        items:items ?? applyLibraryDelta(previous.items,delta),
        duplicateKey:duplicates?.key ?? previous?.duplicateKey,
        duplicateResult:duplicates?.result ?? previous?.duplicateResult,
        metadata
      };
      state.view = view;
      return view;
    });
    state.tail = next.then(() => {}, () => {});
    return next;
  });
  return pending.then(view => {
    const {revision,items,delta,fromRevision,duplicateResult,metadata} = view;
    const same = sinceRevision === revision;
    const incremental = delta && sinceRevision === fromRevision;
    return {...metadata,...duplicateResult,revision,
      ...(same ? {} : incremental ? {itemDelta:delta} : {items})};
  });
}
