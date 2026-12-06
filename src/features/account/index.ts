/**
 * The account (docs/design/compte): sign-up and sign-in with Apple, Google or an e-mail and a
 * password, the forgotten password, the profile step (first name and pseudo) and the gender,
 * over the garden on one glass panel; and the account section of the settings. Everything else
 * in this folder is private.
 */
export { AccountFlowHost, type AccountFlowHostProps } from './account-flow-host';
export { AccountSection } from './account-section';
export { AuthLinkLanding } from './auth-link-landing';
export {
  closeAccountFlow,
  openAccountFlow,
  useAccountFlowRequest,
  type AccountEntry,
} from './flow-store';
export { useOpening, type AppStateSource, type Opening } from './use-opening';
