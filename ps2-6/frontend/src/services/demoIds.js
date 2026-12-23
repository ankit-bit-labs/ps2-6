// Demo identities shared by login users, grievance assign dropdown,
// fieldworker filter and the ps6Service ticket store.
// DEMO AUTH ONLY - not real security. Worker id scheme: PM- (matches the
// fieldworker login user employeeId 'PM-4082' and fieldWorker profile).
export const DEMO_IDS = {
  consumerAlias: 'M001',
  consumerId: 'CON-1001',
  workerIds: ['PM-4082', 'PM-4083'],
};

export const CONSUMER_ID_TO_ALIAS = { 'CON-1001': 'M001' };
export const consumerAliasFor = (consumerId) =>
  CONSUMER_ID_TO_ALIAS[consumerId] || DEMO_IDS.consumerAlias;
