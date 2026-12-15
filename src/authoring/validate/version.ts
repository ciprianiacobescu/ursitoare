/** The validator version stored with each passing validation, and the node-id bound (add-validator-version). */

/**
 * 2 is the first bump from 1 (every validation stored before the node-id bound).
 * 3 adds the profile alias rule, L2_DECIDE_ABSTAIN_UNKNOWN and extracted on generated values.
 * 4 adds L2_UNKNOWN_CONTEXT_SOURCE, the context scope rule and reads_private from private context sources.
 */
export const VALIDATOR_VERSION: number = 4;

export const MAX_NODE_ID_LENGTH: number = 128;
