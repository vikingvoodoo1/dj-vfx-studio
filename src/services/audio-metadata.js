// =========================================================================
// AUDIO METADATA & ID3 EXTRACTOR SERVICE
// Modular client-side audio file reader for drag & drop track triggers:
//   - Extracts exact track duration in seconds via HTMLMediaElement metadata
//   - Parses embedded ID3v2.3 / ID3v2.4 tags (Title, Artist, Album, BPM, Key)
//   - Extracts embedded APIC album artwork as Base64 Data URL
//   - Direct iTunes / Engine DB artwork fallback lookup
// =========================================================================

import { parseAudioFileName } from './scene-triggers.js';

/**
 * Read track duration in seconds using HTMLMediaElement metadata
 * @param {File} file
 * @returns {Promise<number>}
 */
export function getAudioFileDuration(file) {
    return new Promise((resolve) => {
        if (!file || typeof window === 'undefined') return resolve(0);
        try {
            const url = URL.createObjectURL(file);
            const audio = new Audio();
            audio.preload = 'metadata';

            const cleanup = () => {
                try { URL.revokeObjectURL(url); } catch (e) {}
            };

            const timer = setTimeout(() => {
                cleanup();
                resolve(0);
            }, 3000);

            audio.onloadedmetadata = () => {
                clearTimeout(timer);
                const dur = Math.round(audio.duration) || 0;
                cleanup();
                resolve(dur);
            };

            audio.onerror = () => {
                clearTimeout(timer);
                cleanup();
                resolve(0);
            };

            audio.src = url;
        } catch (err) {
            resolve(0);
        }
    });
}

/**
 * Decode text from an ArrayBuffer slice with ID3 encoding byte
 * Encoding 0: ISO-8859-1, 1: UTF-16 with BOM, 2: UTF-16BE, 3: UTF-8
 */
function decodeID3String(buffer, encoding = 0) {
    try {
        if (encoding === 0 || encoding === 3) {
            const decoder = new TextDecoder(encoding === 3 ? 'utf-8' : 'iso-8859-1');
            return decoder.decode(buffer).replace(/\0.*$/g, '').trim();
        } else {
            const decoder = new TextDecoder('utf-16');
            return decoder.decode(buffer).replace(/\0.*$/g, '').trim();
        }
    } catch (e) {
        return '';
    }
}

/**
 * Parse ID3v2 tags from an ArrayBuffer (Title, Artist, Album, BPM, Key, APIC Artwork)
 * @param {ArrayBuffer} buffer
 * @returns {Object}
 */
export function parseID3v2Tags(buffer) {
    const meta = {
        title: '',
        artist: '',
        album: '',
        bpm: 0,
        key: '',
        genre: '',
        artworkUrl: ''
    };

    if (!buffer || buffer.byteLength < 32) return meta;

    const bytes = new Uint8Array(buffer);
    // ID3 header check: "ID3"
    if (bytes[0] !== 0x49 || bytes[1] !== 0x44 || bytes[2] !== 0x33) {
        return meta;
    }

    const version = bytes[3]; // e.g. 3 for ID3v2.3, 4 for ID3v2.4
    if (version < 2 || version > 4) return meta;

    // Synchsafe size of ID3 tag (bytes 6, 7, 8, 9)
    const tagSize = ((bytes[6] & 0x7f) << 21) |
                    ((bytes[7] & 0x7f) << 14) |
                    ((bytes[8] & 0x7f) << 7) |
                    (bytes[9] & 0x7f);

    const maxOffset = Math.min(buffer.byteLength, tagSize + 10);
    let offset = 10;

    while (offset + 10 <= maxOffset) {
        // Frame ID (4 ASCII chars in v2.3 / v2.4)
        const frameId = String.fromCharCode(bytes[offset], bytes[offset + 1], bytes[offset + 2], bytes[offset + 3]);
        if (!/^[A-Z0-9]{4}$/.test(frameId)) break;

        let frameSize = 0;
        if (version === 4) {
            // Synchsafe size in v2.4
            frameSize = ((bytes[offset + 4] & 0x7f) << 21) |
                        ((bytes[offset + 5] & 0x7f) << 14) |
                        ((bytes[offset + 6] & 0x7f) << 7) |
                        (bytes[offset + 7] & 0x7f);
        } else {
            // Standard 32-bit int in v2.3
            frameSize = (bytes[offset + 4] << 24) |
                        (bytes[offset + 5] << 16) |
                        (bytes[offset + 6] << 8) |
                        bytes[offset + 7];
        }

        if (frameSize <= 0 || offset + 10 + frameSize > maxOffset) break;

        const frameDataOffset = offset + 10;
        const encoding = bytes[frameDataOffset];
        const textSlice = buffer.slice(frameDataOffset + 1, frameDataOffset + frameSize);

        if (frameId === 'TIT2') {
            meta.title = decodeID3String(textSlice, encoding);
        } else if (frameId === 'TPE1') {
            meta.artist = decodeID3String(textSlice, encoding);
        } else if (frameId === 'TALB') {
            meta.album = decodeID3String(textSlice, encoding);
        } else if (frameId === 'TBPM') {
            const rawBpm = decodeID3String(textSlice, encoding);
            const parsedBpm = parseFloat(rawBpm);
            if (!isNaN(parsedBpm) && parsedBpm > 40 && parsedBpm < 250) {
                meta.bpm = Math.round(parsedBpm);
            }
        } else if (frameId === 'TKEY') {
            meta.key = decodeID3String(textSlice, encoding).toUpperCase();
        } else if (frameId === 'TCON') {
            meta.genre = decodeID3String(textSlice, encoding);
        } else if (frameId === 'APIC') {
            // Attached picture extraction
            try {
                let imgOffset = frameDataOffset + 1;
                // Read MIME type (null-terminated ASCII)
                let mimeType = 'image/jpeg';
                let mimeEnd = imgOffset;
                while (mimeEnd < frameDataOffset + frameSize && bytes[mimeEnd] !== 0) {
                    mimeEnd++;
                }
                if (mimeEnd > imgOffset) {
                    mimeType = String.fromCharCode.apply(null, bytes.subarray(imgOffset, mimeEnd));
                }
                imgOffset = mimeEnd + 1;
                const pictureType = bytes[imgOffset]; // 3 = Cover (front)
                imgOffset++; // skip picture type
                // Skip description (null-terminated string according to encoding)
                if (encoding === 1 || encoding === 2) {
                    while (imgOffset + 1 < frameDataOffset + frameSize && !(bytes[imgOffset] === 0 && bytes[imgOffset + 1] === 0)) {
                        imgOffset += 2;
                    }
                    imgOffset += 2;
                } else {
                    while (imgOffset < frameDataOffset + frameSize && bytes[imgOffset] !== 0) {
                        imgOffset++;
                    }
                    imgOffset++;
                }

                // Remaining bytes in frame are image data
                if (imgOffset < frameDataOffset + frameSize) {
                    const imgBytes = bytes.subarray(imgOffset, frameDataOffset + frameSize);
                    let binaryStr = '';
                    const chunk = 8192;
                    for (let i = 0; i < imgBytes.length; i += chunk) {
                        binaryStr += String.fromCharCode.apply(null, imgBytes.subarray(i, i + chunk));
                    }
                    const b64 = btoa(binaryStr);
                    const safeMime = (mimeType && mimeType.includes('/')) ? mimeType : 'image/jpeg';
                    meta.artworkUrl = `data:${safeMime};base64,${b64}`;
                }
            } catch (apicErr) {
                // Silently ignore malformed picture frames
            }
        }

        offset += 10 + frameSize;
    }

    return meta;
}

/**
 * Fetch external artwork / album / duration lookup using iTunes Search
 * @param {string} title
 * @param {string} artist
 * @returns {Promise<{ artworkUrl: string, album: string, duration: number }>}
 */
export async function fetchExternalArtworkLookup(title, artist) {
    const cleanTitle = (title || '').replace(/\(.*?\)|\[.*?\]/g, '').trim();
    const cleanArtist = (artist || '').replace(/\(.*?\)|\[.*?\]/g, '').trim();
    if (!cleanTitle && !cleanArtist) return { artworkUrl: '', album: '', duration: 0 };

    try {
        if (typeof window !== 'undefined' && typeof window.fetchTrackArtwork === 'function') {
            const art = await window.fetchTrackArtwork(cleanTitle, cleanArtist);
            if (art) return { artworkUrl: art, album: '', duration: 0 };
        }
    } catch (e) {}

    try {
        const query = cleanArtist ? `${cleanArtist} ${cleanTitle}` : cleanTitle;
        const res = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(query)}&entity=song&limit=1`);
        if (res.ok) {
            const data = await res.json();
            const hit = data.results && data.results[0];
            if (hit) {
                const artworkUrl = hit.artworkUrl100 ? hit.artworkUrl100.replace(/\/\d+x\d+bb\.jpg/i, '/600x600bb.jpg') : '';
                const album = hit.collectionName || '';
                const duration = hit.trackTimeMillis ? Math.round(hit.trackTimeMillis / 1000) : 0;
                return { artworkUrl, album, duration };
            }
        }
    } catch (err) {}

    return { artworkUrl: '', album: '', duration: 0 };
}

/**
 * Complete Audio File Extraction Pipeline:
 *  1. Read audio duration
 *  2. Read first 192KB slice and parse ID3 tags (Title, Artist, Album, BPM, Key, APIC Art)
 *  3. Fallback to filename parsing if title is missing
 *  4. Fallback to external artwork lookup if no embedded art is present
 * @param {File} file
 * @returns {Promise<Object>} Rich track metadata object
 */
export async function extractAudioFileMetadata(file) {
    if (!file) return { title: '', artist: '', source: 'file' };

    // 1. Get track duration
    const duration = await getAudioFileDuration(file);

    // 2. Read first 192KB for ID3 header
    let id3Meta = {};
    try {
        const slice = file.slice(0, 196608);
        const arrayBuf = await slice.arrayBuffer();
        id3Meta = parseID3v2Tags(arrayBuf);
    } catch (e) {
        console.warn('[AudioMetadata] ID3 slice read warning:', e);
    }

    // 3. Fallback to filename parsing if ID3 title is missing
    let title = (id3Meta.title || '').trim();
    let artist = (id3Meta.artist || '').trim();

    if (!title) {
        const fromName = parseAudioFileName(file.name);
        title = fromName.title || file.name.replace(/\.[a-zA-Z0-9]{2,5}$/, '');
        if (!artist && fromName.artist) {
            artist = fromName.artist;
        }
    }

    let album = (id3Meta.album || '').trim();
    let bpm = Number(id3Meta.bpm) || 0;
    let key = (id3Meta.key || '').trim();
    let artworkUrl = (id3Meta.artworkUrl || '').trim();

    // 4. Asynchronously resolve artwork if no embedded art was found
    if (!artworkUrl && title) {
        try {
            const ext = await fetchExternalArtworkLookup(title, artist);
            if (ext.artworkUrl) artworkUrl = ext.artworkUrl;
            if (!album && ext.album) album = ext.album;
        } catch (e) {}
    }

    return {
        title,
        artist,
        album,
        bpm,
        key,
        duration: duration || 0,
        artworkUrl: artworkUrl || '',
        source: 'file',
        fileName: file.name
    };
}

