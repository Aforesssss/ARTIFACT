import {Worker} from 'node:worker_threads';
import {createRequestCache} from './background-work.mjs';

const controllers = new WeakMap();

export function runWarmSearch(library, operation, input = {}) {
  let state = controllers.get(library);
  if (!state) {
    const worker = new Worker(new URL('./warm-search-worker.mjs', import.meta.url));
    const jobs = new Map();
    const changes = new Map();
    const dispose = error => {
      if (controllers.get(library) !== state) return;
      controllers.delete(library);
      state.unsubscribe?.();
      for (const job of jobs.values()) job.reject(error);
      jobs.clear();
    };
    state = {worker, jobs, changes, sequence: 0};
    controllers.set(library, state);
    state.unsubscribe = library.observeChanges?.((table, id) => {
      if (!changes.has(table)) changes.set(table, new Set());
      changes.get(table).add(id);
    }, () => {
      dispose(Error('Библиотека закрыта'));
      void worker.terminate();
    });
    worker.on('message', ({id, result, error}) => {
      const job = jobs.get(id);
      if (!job) return;
      jobs.delete(id);
      if (error) job.reject(Error(error));
      else job.resolve(result);
      if (!jobs.size) worker.unref();
    });
    worker.on('error', dispose);
    worker.on('exit', code => dispose(Error(`Воркер библиотеки остановился (${code}). Повторите запрос.`)));
  }
  const id = ++state.sequence;
  const changes = [...state.changes].map(([table, ids]) => [table, [...ids]]);
  return new Promise((resolve, reject) => {
    state.jobs.set(id, {resolve, reject});
    state.worker.ref();
    try {
      state.worker.postMessage({id, directory: library.directory, operation, input, changes});
      state.changes.clear();
    } catch (error) {
      state.jobs.delete(id);
      if (!state.jobs.size) state.worker.unref();
      reject(error);
    }
  });
}

const tasteCache = createRequestCache(3);
export function tasteReview(library, id, options = {}) {
  return tasteCache(library, JSON.stringify([library.revision,id,options]), () =>
    runWarmSearch(library, 'taste', {id, options}));
}
