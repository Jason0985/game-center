import { Injectable } from '@angular/core';
import { supabase } from '../supabase.client';
import { Profile } from '../features/profile/profile.model';
import { ActionResult, failure } from './supabase-errors';

export type FriendshipStatus = 'pending' | 'accepted' | 'declined' | 'blocked';

// Beziehung aus Sicht des eingeloggten Users
export interface FriendRelation {
  friendshipId: string;
  profile: Profile;
  status: FriendshipStatus;
  outgoing: boolean;
}

// Direktvergleich mit einem Freund (friend_head_to_head): gemeinsame Online-Spiele
export interface HeadToHead {
  played: number;
  my_wins: number;
  their_wins: number;
  // Besser bzw. schlechter platziert als der Freund
  ahead: number;
  behind: number;
  last_played: string | null;
  games: { game_key: string; played: number; my_wins: number; their_wins: number }[];
}

// Eine Person und die Beziehung zu ihr (relation null = noch keine Anfrage)
export interface PersonInfo {
  profile: Profile;
  relation: Omit<FriendRelation, 'profile'> | null;
}

interface FriendshipRow {
  id: string;
  requester_id: string;
  addressee_id: string;
  status: FriendshipStatus;
}

@Injectable({
  providedIn: 'root',
})
export class FriendsService {
  // null = Laden fehlgeschlagen
  async getRelations(userId: string): Promise<FriendRelation[] | null> {
    const { data, error } = await supabase
      .from('friendships')
      .select('id, requester_id, addressee_id, status')
      .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`);

    if (error) {
      console.error('Freundschaften konnten nicht geladen werden.', error);
      return null;
    }

    if (!data?.length) {
      return [];
    }

    const rows = data as FriendshipRow[];
    const otherIds = rows.map((row) =>
      row.requester_id === userId ? row.addressee_id : row.requester_id,
    );

    const { data: profiles, error: profileError } = await supabase
      .from('profiles')
      .select('*')
      .in('id', otherIds);

    if (profileError) {
      console.error('Profile der Freunde konnten nicht geladen werden.', profileError);
      return null;
    }

    const profilesById = new Map((profiles as Profile[]).map((profile) => [profile.id, profile]));

    return rows.flatMap((row) => {
      const outgoing = row.requester_id === userId;
      const profile = profilesById.get(outgoing ? row.addressee_id : row.requester_id);
      return profile ? [{ friendshipId: row.id, profile, status: row.status, outgoing }] : [];
    });
  }

  // null = Laden fehlgeschlagen
  async getPerson(userId: string, personId: string): Promise<PersonInfo | null> {
    const [profile, rows] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', personId).maybeSingle(),
      supabase
        .from('friendships')
        .select('id, requester_id, addressee_id, status')
        .or(
          `and(requester_id.eq.${userId},addressee_id.eq.${personId}),` +
            `and(requester_id.eq.${personId},addressee_id.eq.${userId})`,
        ),
    ]);
    if (profile.error || rows.error || !profile.data) {
      console.error('Person konnte nicht geladen werden.', profile.error ?? rows.error);
      return null;
    }
    const found = (rows.data as FriendshipRow[]) ?? [];
    const row = found.find((item) => item.status === 'accepted') ?? found[0];
    return {
      profile: profile.data as Profile,
      relation: row
        ? { friendshipId: row.id, status: row.status, outgoing: row.requester_id === userId }
        : null,
    };
  }

  async addFriend(userId: string, friendId: string): Promise<ActionResult> {
    const { error } = await supabase.from('friendships').insert({
      requester_id: userId,
      addressee_id: friendId,
      status: 'pending',
    });

    if (error?.code === '23505') {
      return { ok: false, message: 'Zwischen euch gibt es bereits eine Anfrage.' };
    }

    return error
      ? failure('Freundschaftsanfrage konnte nicht gesendet werden.', error)
      : { ok: true };
  }

  // Eingehende Anfrage annehmen oder ablehnen (ablehnen löscht sie, dann kann später neu
  // angefragt werden). Die Benachrichtigungen räumt die Datenbank auf.
  async answerRequest(friendshipId: string, accept: boolean): Promise<ActionResult> {
    const request = accept
      ? supabase
          .from('friendships')
          .update({ status: 'accepted', updated_at: new Date().toISOString() })
      : supabase.from('friendships').delete();

    const { data, error } = await request
      .eq('id', friendshipId)
      .eq('status', 'pending')
      .select('id');

    if (error) {
      return failure('Freundschaftsanfrage konnte nicht beantwortet werden.', error);
    }
    return data?.length
      ? { ok: true }
      : { ok: false, message: 'Diese Anfrage ist nicht mehr offen.' };
  }

  // null = Laden fehlgeschlagen
  async headToHead(friendId: string): Promise<HeadToHead | null> {
    const { data, error } = await supabase.rpc('friend_head_to_head', { p_friend_id: friendId });
    if (error) {
      console.error('Direktvergleich konnte nicht geladen werden.', error);
      return null;
    }
    return data as HeadToHead;
  }

  // Freund entfernen (oder offene Anfrage zurückziehen)
  async removeFriendship(friendshipId: string): Promise<ActionResult> {
    const { data, error } = await supabase
      .from('friendships')
      .delete()
      .eq('id', friendshipId)
      .select('id');

    if (error) {
      return failure('Freund konnte nicht entfernt werden.', error);
    }

    return data?.length
      ? { ok: true }
      : { ok: false, message: 'Diese Freundschaft besteht nicht mehr.' };
  }
}
