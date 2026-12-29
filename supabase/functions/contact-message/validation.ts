export function validChallenge(challenge: { answer: string; expires_at: string } | null, answer: string, now = Date.now()) {
  return !!challenge && challenge.answer === answer && new Date(challenge.expires_at).getTime() > now;
}
