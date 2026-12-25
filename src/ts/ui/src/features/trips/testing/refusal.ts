// The refusals of the fake servers, as the real one sends them.
import { BinaryWriter } from '@bufbuild/protobuf/wire';

import { ConnectError, type Code } from '@voyager/grpc-client';

/** A refusal as the server sends it: a status, and a google.rpc.ErrorInfo of Voyager with its reason. */
export function refusal(code: Code, reason: string): ConnectError {
  const error = new ConnectError('The request was refused.', code);
  const info = new BinaryWriter().uint32(10).string(reason).uint32(18).string('voyager').finish();
  error.details.push({ type: 'google.rpc.ErrorInfo', value: info });
  return error;
}
