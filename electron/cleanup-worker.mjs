import {parentPort,workerData} from 'node:worker_threads';import {cleanupMatches} from './cleanup-search.mjs';
const data=workerData.directory?(await import('./review-snapshot.mjs')).readReviewSnapshot(workerData.directory):workerData;
parentPort.postMessage(cleanupMatches(data.items,data.samples,workerData.ids,workerData.options));
