/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { getDuelGameName } from './duelGames'

export function shareLinkFor(code: string): string {
  return `${window.location.origin}/?duelo=${code}`
}

export interface InviteShareData {
  title: string
  text: string
  url: string
}

export function buildInviteShareData(
  code: string,
  hostName: string,
  gameId?: string | null,
): InviteShareData {
  return {
    title: `${hostName} te desafiou no NeuroSync`,
    text: `Duelo 1v1 em tempo real de ${getDuelGameName(gameId)} (60s). Entre na sala ${code} e jogue agora.`,
    url: shareLinkFor(code),
  }
}
