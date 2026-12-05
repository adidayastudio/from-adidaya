const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');
const ts = require('typescript');

const source = ts.transpileModule(readFileSync('lib/api/crewProfile.ts', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;

function loadProfileApi({ platform = 'web', fileType = '', size = 3, uploadError, rpcError } = {}) {
    const calls = [];
    const profiles = new Map();
    const supabase = {
        rpc: async (name, args) => {
            calls.push({ name, args });
            if (rpcError) return { error: rpcError };
            if (name === 'get_crew_member_profile') return { data: profiles.get(args.member_id) ?? null };
            profiles.set(args.member_id, args.profile_data);
            return { data: { name: args.member_data.name, initials: args.member_data.initials } };
        },
        storage: {
            from: bucket => ({
                upload: async (path, bytes, options) => {
                    calls.push({ bucket, path, bytes, options });
                    return { error: uploadError };
                },
                createSignedUrl: async (path, lifetime) => {
                    calls.push({ bucket, path, lifetime });
                    return { data: { signedUrl: `https://example.test/signed/${path}` } };
                },
            }),
        },
    };
    const dependencies = {
        'react-native': { Platform: { OS: platform } },
        'expo-file-system/legacy': {
            EncodingType: { Base64: 'base64' },
            readAsStringAsync: async () => {
                calls.push({ name: 'native file read' });
                return 'AQID';
            },
        },
        'base64-arraybuffer': { decode: () => new ArrayBuffer(size) },
        '../supabase': { supabase },
    };
    const context = {
        exports: {},
        require: name => dependencies[name],
        fetch: async () => ({
            ok: true,
            headers: { get: () => fileType },
            arrayBuffer: async () => new ArrayBuffer(size),
        }),
    };
    vm.runInNewContext(source, context);
    return { api: context.exports, calls };
}

const member = {
    id: '4f54daac-6141-4535-8b98-6e9cefcfd2fb',
    name: 'Example Crew',
    initials: 'EC',
    role: 'HELPER',
    status: 'ACTIVE',
    skillTags: ['Concrete'],
    projectCode: '039-RBH',
    baseDailyRate: 100000,
    overtimeDailyRate: 140000,
    otRate1: 12000,
    otRate2: 18000,
    otRate3: 24000,
};

test('browser uploads PDFs and photos to private storage and signs files when opened', async () => {
    const { api, calls } = loadProfileApi();
    const pdfPath = await api.uploadCrewProfileFile(member.id, { uri: 'blob:pdf', name: 'contract.PDF' });
    const photoPath = await api.uploadCrewProfileFile(member.id, { uri: 'blob:photo', name: 'photo.png', mimeType: 'image/png' });

    assert.ok(pdfPath.startsWith(member.id + '/') && pdfPath.endsWith('.pdf'));
    assert.ok(photoPath.endsWith('.png'));
    assert.equal(calls[0].bucket, 'crew-profile-documents');
    assert.equal(calls[0].options.contentType, 'application/pdf');
    assert.equal(calls[1].options.contentType, 'image/png');
    assert.equal(await api.openCrewProfileFile(pdfPath), `https://example.test/signed/${pdfPath}`);
    assert.equal(calls[2].lifetime, 900);
    assert.ok(calls.every(call => call.name !== 'native file read'));
});

test('native picker paths go through the native file reader', async () => {
    const { api, calls } = loadProfileApi({ platform: 'android' });
    await api.uploadCrewProfileFile(member.id, { uri: 'file:///contract.pdf', name: 'contract.pdf' });
    assert.equal(calls[0].name, 'native file read');
    assert.equal(calls[1].bytes.byteLength, 3);
});

test('profile details and attachment paths reload after saving with the same crew ID', async () => {
    const { api, calls } = loadProfileApi();
    const path = await api.uploadCrewProfileFile(member.id, { uri: 'blob:pdf', name: 'contract.pdf' });
    const profile = {
        nickname: 'Example',
        birthDate: '1990-01-02',
        homeAddress: 'Example address',
        bankAccountName: 'Example Crew',
        documents: [{ id: 'doc-1', type: 'OTHER', label: 'Contract', fileName: 'contract.pdf', fileUrl: '', storagePath: path }],
    };

    const saved = await api.saveCrewProfile(member, profile);
    assert.equal(saved.id, member.id);
    assert.equal(saved.projectCode, '039-RBH');
    const write = calls.find(call => call.name === 'save_crew_member_profile').args;
    assert.equal(write.member_data.ot_rate_3, 24000);
    assert.equal(write.member_data.current_project_code, undefined);
    const reloaded = await api.fetchCrewProfile(member.id);
    assert.equal(reloaded.birthDate, profile.birthDate);
    assert.equal(reloaded.nickname, profile.nickname);
    assert.equal(reloaded.homeAddress, profile.homeAddress);
    assert.equal(reloaded.bankAccountName, profile.bankAccountName);
    assert.equal(reloaded.documents[0].storagePath, path);

    await api.saveCrewProfile(member, { ...profile, documents: [] });
    assert.equal((await api.fetchCrewProfile(member.id)).documents.length, 0);
});

test('empty, oversized and unsupported files are rejected before sending them to storage', async () => {
    for (const [options, filename, expected] of [
        [{ size: 0 }, 'contract.pdf', /empty/],
        [{ size: 15 * 1024 * 1024 + 1 }, 'contract.pdf', /15 MB/],
        [{}, 'script.svg', /supported image/],
    ]) {
        const { api, calls } = loadProfileApi(options);
        await assert.rejects(api.uploadCrewProfileFile(member.id, { uri: 'blob:file', name: filename }), expected);
        assert.equal(calls.length, 0);
    }
});

test('storage and save errors reach the form', async () => {
    const failedUpload = loadProfileApi({ uploadError: { message: 'Permission denied' } });
    await assert.rejects(failedUpload.api.uploadCrewProfileFile(member.id, { uri: 'blob:file', name: 'contract.pdf' }), /Permission denied/);
    const failedSave = loadProfileApi({ rpcError: { message: 'Crew member no longer exists.' } });
    await assert.rejects(failedSave.api.saveCrewProfile(member, { documents: [] }), /no longer exists/);
});
