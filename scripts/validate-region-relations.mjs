/** Shared canonical validation — validate-region-relations. */
import { tenruslParseArgs, tenruslValidateNormalizedInput } from './normalize-ids.mjs';
import { tenruslIsMain, tenruslRunCli } from './normalize-names.mjs';
if (tenruslIsMain(import.meta.url)) tenruslRunCli(() => console.log('TenRusl PASS: validate-region-relations', tenruslValidateNormalizedInput(tenruslParseArgs(['stage']))));
