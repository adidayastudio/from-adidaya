import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import { uploadFinanceFile, uploadFinanceFileBase64 } from './api/finance';

export interface UploadFile {
    uri: string;
    path?: string;
    name?: string | null;
    fileName?: string | null;
    mimeType?: string;
    base64?: string | null;
    file?: File;
    uploadedPath?: string;
}

export function isLocalFinanceAttachment(file: UploadFile): boolean {
    return !file.uploadedPath && (!!file.file || /^(blob:|data:|file:|content:|ph:)/i.test(file.uri));
}

export async function uploadFinanceAttachment(file: UploadFile, folder: string, onUploaded?: () => void): Promise<string> {
    // Existing storage paths and remote attachments are already persisted.
    if (!isLocalFinanceAttachment(file)) return file.uploadedPath || file.path || file.uri;
    const mimeByExtension: Record<string, string> = {
        pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png',
        heic: 'image/heic', heif: 'image/heif', webp: 'image/webp', gif: 'image/gif',
        doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    };
    const dataMime = file.uri.match(/^data:([^;,]+)/i)?.[1];
    const name = file.file?.name || file.fileName || file.name || file.uri.split(/[?#]/)[0];
    const extension = name.match(/\.([a-z0-9]+)$/i)?.[1]?.toLowerCase();
    const uploadType = (actualType?: string) => {
        const mime = (actualType && actualType !== 'application/octet-stream' ? actualType : undefined)
            || (file.mimeType && file.mimeType !== 'application/octet-stream' ? file.mimeType : undefined)
            || dataMime || mimeByExtension[extension || ''] || 'application/octet-stream';
        const ext = extension && mimeByExtension[extension] === mime ? extension
            : Object.keys(mimeByExtension).find(key => mimeByExtension[key] === mime) || extension || 'bin';
        return { mime, ext };
    };
    try {
        if (Platform.OS === 'web' && (file.file || (!file.base64 && !file.uri.startsWith('data:')))) {
            let binary: File | ArrayBuffer;
            let actualType = file.file?.type;
            if (file.file) {
                if (file.file.size === 0) throw new Error('Attachment is empty. Please select the file again.');
                binary = file.file;
            } else {
                const response = await fetch(file.uri);
                if (!response.ok) throw new Error('Unable to read the selected attachment.');
                actualType = response.headers?.get('content-type')?.split(';')[0];
                binary = await response.arrayBuffer();
                if (!binary.byteLength) throw new Error('Attachment is empty. Please select the file again.');
            }
            const { mime, ext } = uploadType(actualType);
            const path = await uploadFinanceFile(binary, ext, mime, folder);
            onUploaded?.();
            return path;
        }
        let base64 = file.base64;
        if (!base64) {
            if (file.uri.startsWith('data:') && file.uri.includes(';base64,')) {
                base64 = file.uri.slice(file.uri.indexOf(',') + 1);
            } else {
                base64 = await FileSystem.readAsStringAsync(file.uri, { encoding: FileSystem.EncodingType.Base64 });
            }
        }
        if (!base64) throw new Error('Attachment is empty. Please select the file again.');
        const { mime, ext } = uploadType();
        const path = await uploadFinanceFileBase64(base64, ext, mime, folder);
        onUploaded?.();
        return path;
    } catch (error: any) {
        throw new Error(`Failed to upload ${file.fileName || file.name || 'attachment'}: ${error?.message || 'Please try again.'}`);
    }
}
