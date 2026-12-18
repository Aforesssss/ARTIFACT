import {parentPort,workerData} from 'node:worker_threads';
import {groupUnnamed} from './unnamed-groups.mjs';
import {unnamedSummary,reviewUnnamedCharacter} from './unnamed-character.mjs';
const data=workerData.directory?(await import('./review-snapshot.mjs')).readReviewSnapshot(workerData.directory):workerData;
parentPort.postMessage(workerData.name?reviewUnnamedCharacter(data.items,data.profiles,workerData.name):workerData.summaryOnly?unnamedSummary(data.items,data.profiles):groupUnnamed(data.items,data.profiles));
