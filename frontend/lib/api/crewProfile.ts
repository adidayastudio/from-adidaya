import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import { decode } from 'base64-arraybuffer';
import type { CrewDocument, CrewMember } from '@/components/crew/mockData';
import { supabase } from '../supabase';

const bucket = 'crew-profile-documents';
const extensions: Record<string, string> = {
    'application/pdf': 'pdf',
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'image/heic': 'heic',
    'image/heif': 'heif',
};

export interface CrewProfile {
    nickname?: string;
    birthDate?: string;
    homeAddress?: string;
    bankAccountName?: string;
    photoPath?: string;
    documents: CrewDocument[];
}

export async function fetchCrewProfile(memberId: string): Promise<CrewProfile> {
    const { data, error } = await supabase.rpc('get_crew_member_profile', { member_id: memberId });
    if (error) throw new Error(error.message);

    return {
        nickname: data?.nickname ?? undefined,
        birthDate: data?.birth_date ?? undefined,
        homeAddress: data?.home_address ?? undefined,
        bankAccountName: data?.bank_account_name ?? undefined,
        photoPath: data?.photo_path ?? undefined,
        documents: data?.documents ?? [],
    };
}

export async function saveCrewProfile(member: CrewMember, profile: CrewProfile): Promise<CrewMember> {
    const { data, error } = await supabase.rpc('save_crew_member_profile', {
        member_id: member.id,
        member_data: {
            name: member.name,
            initials: member.initials,
            nik: member.nik ?? null,
            phone: member.phone ?? null,
            email: member.email ?? null,
            role: member.role,
            status: member.status,
            skill_tags: member.skillTags,
            bank_name: member.bankName ?? null,
            bank_account: member.bankAccountNumber ?? null,
            base_daily_rate: member.baseDailyRate,
            overtime_daily_rate: member.overtimeDailyRate,
            ot_rate_1: member.otRate1,
            ot_rate_2: member.otRate2,
            ot_rate_3: member.otRate3,
        },
        profile_data: {
            nickname: profile.nickname ?? null,
            birth_date: profile.birthDate ?? null,
            home_address: profile.homeAddress ?? null,
            bank_account_name: profile.bankAccountName ?? null,
            photo_path: profile.photoPath ?? null,
            documents: profile.documents,
        },
    });
    if (error) throw new Error(error.message);
    if (!data) throw new Error('Crew profile save returned no record.');
    return { ...member, name: data.name, initials: data.initials };
}

export async function uploadCrewProfileFile(memberId: string, file: { uri: string; name: string; mimeType?: string }): Promise<string> {
    let mimeType = file.mimeType;
    let bytes: ArrayBuffer;
    if (Platform.OS === 'web') {
        const response = await fetch(file.uri);
        if (!response.ok) throw new Error('The file could not be read. Please select it again.');
        const responseType = response.headers.get('content-type')?.split(';')[0];
        if (!mimeType && responseType && extensions[responseType]) mimeType = responseType;
        bytes = await response.arrayBuffer();
    } else {
        bytes = decode(await FileSystem.readAsStringAsync(file.uri, { encoding: FileSystem.EncodingType.Base64 }));
    }
    const suffix = file.name.split('.').pop()?.toLowerCase();
    if (!mimeType || mimeType === 'application/octet-stream') {
        mimeType = suffix === 'jpeg' ? 'image/jpeg' : Object.keys(extensions).find(type => extensions[type] === suffix);
    }
    if (!mimeType || !extensions[mimeType]) throw new Error('Choose a PDF or a supported image.');
    if (!bytes.byteLength) throw new Error('The selected file is empty.');
    if (bytes.byteLength > 15 * 1024 * 1024) throw new Error('The file must be 15 MB or smaller.');

    const key = `${memberId}/${Date.now()}-${Math.random().toString(36).slice(2)}.${extensions[mimeType]}`;
    const { error } = await supabase.storage.from(bucket).upload(key, bytes, { contentType: mimeType, upsert: false });
    if (error) throw new Error(`Upload failed: ${error.message}`);
    return key;
}

export async function openCrewProfileFile(path: string): Promise<string> {
    const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, 900);
    if (error) throw new Error(error.message);
    return data.signedUrl;
}
