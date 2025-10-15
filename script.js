// Audio Context and Nodes
let audioContext = null;
let masterGain = null;
let filter = null;
let reverb = null;

// Settings
let audioSettings = {
    volume: 0.5,
    attack: 0.01,
    release: 1.5,
    filterFreq: 1000,
    reverb: 0.2
};

let soundMode = 'piano'; // 'piano' or 'oscillator'
let waveform = 'sine';
let isPlaying = false;

// Active notes tracking
const activeOscillators = new Map();
const activePianoNotes = new Map();

// Pressed keys tracking for visual feedback
const pressedKeys = new Set();

// Piano notes data
const notes = [
    { note: 'C4', frequency: 261.63, type: 'white', position: 0, key: 'a' },
    { note: 'C#4', frequency: 277.18, type: 'black', position: 0, key: 'w' },
    { note: 'D4', frequency: 293.66, type: 'white', position: 1, key: 's' },
    { note: 'D#4', frequency: 311.13, type: 'black', position: 1, key: 'e' },
    { note: 'E4', frequency: 329.63, type: 'white', position: 2, key: 'd' },
    { note: 'F4', frequency: 349.23, type: 'white', position: 3, key: 'f' },
    { note: 'F#4', frequency: 369.99, type: 'black', position: 3, key: 't' },
    { note: 'G4', frequency: 392.00, type: 'white', position: 4, key: 'g' },
    { note: 'G#4', frequency: 415.30, type: 'black', position: 4, key: 'y' },
    { note: 'A4', frequency: 440.00, type: 'white', position: 5, key: 'h' },
    { note: 'A#4', frequency: 466.16, type: 'black', position: 5, key: 'u' },
    { note: 'B4', frequency: 493.88, type: 'white', position: 6, key: 'j' },
];

// Second octave
const secondOctaveKeys = {
    'a': 'k', 'w': 'o', 's': 'l', 'e': 'p', 'd': ';', 'f': "'",
    't': ']', 'g': 'Enter', 'y': '\\', 'h': 'z', 'u': 'x', 'j': 'c'
};

const allNotes = [
    ...notes,
    ...notes.map(note => ({
        note: note.note.replace('4', '5'),
        frequency: note.frequency * 2,
        type: note.type,
        position: note.position + 7,
        key: secondOctaveKeys[note.key]
    }))
];

// Create keyboard mapping
const keyboardMap = new Map(allNotes.map(note => [note.key.toLowerCase(), note]));

// Initialize Audio
async function initializeAudio() {
    try {
        audioContext = new (window.AudioContext || window.webkitAudioContext)();
        
        // Create master gain
        masterGain = audioContext.createGain();
        masterGain.gain.value = audioSettings.volume;
        
        // Create filter
        filter = audioContext.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = audioSettings.filterFreq;
        filter.Q.value = 1;
        
        // Create reverb
        reverb = audioContext.createConvolver();
        const reverbBuffer = createReverbImpulse(audioContext, 2, 2, false);
        reverb.buffer = reverbBuffer;
        
        // Connect audio graph
        masterGain.connect(filter);
        filter.connect(reverb);
        reverb.connect(audioContext.destination);
        filter.connect(audioContext.destination); // Dry signal
        
        isPlaying = true;
        document.getElementById('init-audio').style.display = 'none';
        
        console.log('Audio initialized successfully');
    } catch (error) {
        console.error('Failed to initialize audio:', error);
        alert('Failed to initialize audio. Please check your browser permissions.');
    }
}

// Create Reverb Impulse
function createReverbImpulse(context, duration, decay, reverse) {
    const length = context.sampleRate * duration;
    const impulse = context.createBuffer(2, length, context.sampleRate);
    
    for (let channel = 0; channel < 2; channel++) {
        const channelData = impulse.getChannelData(channel);
        for (let i = 0; i < length; i++) {
            const n = reverse ? length - i : i;
            channelData[i] = (Math.random() * 2 - 1) * Math.pow(1 - n / length, decay);
        }
    }
    
    return impulse;
}

// Play Note
function playNote(frequency, note) {
    if (!audioContext || !masterGain) return;
    
    stopNote(note);
    
    if (soundMode === 'piano') {
        playPianoNote(frequency, note);
    } else {
        playOscillatorNote(frequency, note);
    }
}

// Play Piano Note
function playPianoNote(frequency, note) {
    try {
        const now = audioContext.currentTime;
        
        const noteGain = audioContext.createGain();
        const oscillators = [];
        
        // Fundamental
        const fundamental = audioContext.createOscillator();
        fundamental.frequency.value = frequency;
        fundamental.type = 'triangle';
        const fundamentalGain = audioContext.createGain();
        fundamentalGain.gain.value = 0.8;
        fundamental.connect(fundamentalGain);
        fundamentalGain.connect(noteGain);
        oscillators.push(fundamental);
        
        // Second harmonic
        const secondHarmonic = audioContext.createOscillator();
        secondHarmonic.frequency.value = frequency * 2;
        secondHarmonic.type = 'triangle';
        const secondGain = audioContext.createGain();
        secondGain.gain.value = 0.3;
        secondHarmonic.connect(secondGain);
        secondGain.connect(noteGain);
        oscillators.push(secondHarmonic);
        
        // Third harmonic
        const thirdHarmonic = audioContext.createOscillator();
        thirdHarmonic.frequency.value = frequency * 3;
        thirdHarmonic.type = 'sine';
        const thirdGain = audioContext.createGain();
        thirdGain.gain.value = 0.15;
        thirdHarmonic.connect(thirdGain);
        thirdGain.connect(noteGain);
        oscillators.push(thirdHarmonic);
        
        // Fourth harmonic
        const fourthHarmonic = audioContext.createOscillator();
        fourthHarmonic.frequency.value = frequency * 4;
        fourthHarmonic.type = 'sine';
        const fourthGain = audioContext.createGain();
        fourthGain.gain.value = 0.08;
        fourthHarmonic.connect(fourthGain);
        fourthGain.connect(noteGain);
        oscillators.push(fourthHarmonic);
        
        // Detuned oscillator
        const detuned = audioContext.createOscillator();
        detuned.frequency.value = frequency * 1.002;
        detuned.type = 'triangle';
        const detunedGain = audioContext.createGain();
        detunedGain.gain.value = 0.2;
        detuned.connect(detunedGain);
        detunedGain.connect(noteGain);
        oscillators.push(detuned);
        
        // Envelope
        noteGain.gain.setValueAtTime(0, now);
        noteGain.gain.linearRampToValueAtTime(audioSettings.volume, now + audioSettings.attack);
        noteGain.gain.exponentialRampToValueAtTime(audioSettings.volume * 0.7, now + audioSettings.attack + 0.1);
        
        noteGain.connect(masterGain);
        
        oscillators.forEach(osc => osc.start(now));
        
        activePianoNotes.set(note, { oscillators, gainNode: noteGain });
    } catch (error) {
        console.error('Error playing piano note:', error);
    }
}

// Play Oscillator Note
function playOscillatorNote(frequency, note) {
    try {
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        
        oscillator.type = waveform;
        oscillator.frequency.value = frequency;
        
        gainNode.gain.setValueAtTime(0, audioContext.currentTime);
        gainNode.gain.linearRampToValueAtTime(audioSettings.volume, audioContext.currentTime + audioSettings.attack);
        
        oscillator.connect(gainNode);
        gainNode.connect(masterGain);
        
        oscillator.start();
        
        activeOscillators.set(note, { osc: oscillator, gain: gainNode });
    } catch (error) {
        console.error('Error playing oscillator note:', error);
    }
}

// Stop Note
function stopNote(note) {
    if (soundMode === 'piano') {
        stopPianoNote(note);
    } else {
        stopOscillatorNote(note);
    }
}

// Stop Piano Note
function stopPianoNote(note) {
    const activeNote = activePianoNotes.get(note);
    if (!activeNote) return;
    
    try {
        const now = audioContext.currentTime;
        const effectiveRelease = Math.min(audioSettings.release, 3.0);
        const { oscillators, gainNode } = activeNote;
        
        const currentGain = gainNode.gain.value;
        gainNode.gain.cancelScheduledValues(now);
        gainNode.gain.setValueAtTime(currentGain, now);
        
        const targetGain = 0.0001;
        if (effectiveRelease < 0.1) {
            gainNode.gain.linearRampToValueAtTime(0, now + effectiveRelease);
        } else {
            gainNode.gain.exponentialRampToValueAtTime(targetGain, now + effectiveRelease);
        }
        
        const stopTime = now + effectiveRelease + 0.1;
        
        oscillators.forEach(osc => {
            try {
                osc.stop(stopTime);
            } catch (e) {
                console.warn('Error stopping oscillator:', e);
            }
        });
        
        setTimeout(() => {
            try {
                gainNode.disconnect();
                oscillators.forEach(osc => {
                    try {
                        osc.disconnect();
                    } catch (e) {}
                });
            } catch (e) {
                console.warn('Error during cleanup:', e);
            }
        }, (effectiveRelease + 0.2) * 1000);
        
        activePianoNotes.delete(note);
    } catch (error) {
        console.error('Error stopping piano note:', error);
        activePianoNotes.delete(note);
    }
}

// Stop Oscillator Note
function stopOscillatorNote(note) {
    const activeNote = activeOscillators.get(note);
    if (!activeNote) return;
    
    try {
        const { osc, gain } = activeNote;
        const releaseTime = Math.min(audioSettings.release, 2.0);
        
        gain.gain.linearRampToValueAtTime(0, audioContext.currentTime + releaseTime);
        osc.stop(audioContext.currentTime + releaseTime);
        
        activeOscillators.delete(note);
    } catch (error) {
        console.error('Error stopping oscillator:', error);
        activeOscillators.delete(note);
    }
}

// Stop All Notes
function stopAllNotes() {
    activePianoNotes.forEach((note, noteName) => {
        try {
            const { oscillators, gainNode } = note;
            gainNode.gain.setValueAtTime(0, audioContext?.currentTime || 0);
            oscillators.forEach(osc => {
                try {
                    osc.stop();
                } catch (e) {}
            });
        } catch (e) {}
    });
    activePianoNotes.clear();
    
    activeOscillators.forEach((note, noteName) => {
        try {
            note.gain.gain.setValueAtTime(0, audioContext?.currentTime || 0);
            note.osc.stop();
        } catch (e) {}
    });
    activeOscillators.clear();
}

// Emergency Stop
function emergencyStop() {
    stopAllNotes();
    if (masterGain) {
        masterGain.gain.setValueAtTime(0, audioContext?.currentTime || 0);
        setTimeout(() => {
            if (masterGain) {
                masterGain.gain.setValueAtTime(audioSettings.volume, audioContext?.currentTime || 0);
            }
        }, 100);
    }
}

// Update Audio Setting
function updateAudioSetting(setting, value) {
    audioSettings[setting] = value;
    
    if (setting === 'volume' && masterGain) {
        masterGain.gain.value = value;
    } else if (setting === 'filterFreq' && filter) {
        filter.frequency.value = value;
    }
}

// Initialize Piano Keys
function initPiano() {
    const pianoElement = document.getElementById('piano');
    
    const whiteKeys = allNotes.filter(n => n.type === 'white');
    const blackKeys = allNotes.filter(n => n.type === 'black');
    
    // Create white keys
    whiteKeys.forEach(keyData => {
        const keyElement = document.createElement('div');
        keyElement.className = 'key white';
        keyElement.dataset.note = keyData.note;
        keyElement.dataset.key = keyData.key;
        keyElement.style.left = `${keyData.position * 50}px`;
        keyElement.style.width = '48px';
        keyElement.style.height = '200px';
        
        const noteLabel = document.createElement('span');
        noteLabel.className = 'key-note';
        noteLabel.textContent = keyData.note.replace(/[0-9]/g, '');
        keyElement.appendChild(noteLabel);
        
        const keyLabel = document.createElement('span');
        keyLabel.className = 'key-label';
        keyLabel.textContent = keyData.key === 'Enter' ? '↵' : keyData.key.toUpperCase();
        keyElement.appendChild(keyLabel);
        
        keyElement.addEventListener('mousedown', () => {
            playNote(keyData.frequency, keyData.note);
            keyElement.classList.add('pressed');
        });
        
        keyElement.addEventListener('mouseup', () => {
            stopNote(keyData.note);
            keyElement.classList.remove('pressed');
        });
        
        keyElement.addEventListener('mouseleave', () => {
            stopNote(keyData.note);
            keyElement.classList.remove('pressed');
        });
        
        pianoElement.appendChild(keyElement);
    });
    
    // Create black keys
    blackKeys.forEach(keyData => {
        const keyElement = document.createElement('div');
        keyElement.className = 'key black';
        keyElement.dataset.note = keyData.note;
        keyElement.dataset.key = keyData.key;
        
        const whiteKeyWidth = 48;
        const blackKeyWidth = 30;
        const whiteKeySpacing = 50;
        const basePosition = keyData.position * whiteKeySpacing;
        const offset = whiteKeyWidth * 0.65;
        const leftPosition = basePosition + offset - (blackKeyWidth / 2);
        
        keyElement.style.left = `${leftPosition}px`;
        keyElement.style.width = '30px';
        keyElement.style.height = '120px';
        
        const keyLabel = document.createElement('span');
        keyLabel.className = 'key-label';
        keyLabel.textContent = keyData.key.toUpperCase();
        keyElement.appendChild(keyLabel);
        
        keyElement.addEventListener('mousedown', () => {
            playNote(keyData.frequency, keyData.note);
            keyElement.classList.add('pressed');
        });
        
        keyElement.addEventListener('mouseup', () => {
            stopNote(keyData.note);
            keyElement.classList.remove('pressed');
        });
        
        keyElement.addEventListener('mouseleave', () => {
            stopNote(keyData.note);
            keyElement.classList.remove('pressed');
        });
        
        pianoElement.appendChild(keyElement);
    });
}

// Initialize Knobs
function initKnobs() {
    const knobs = document.querySelectorAll('.knob');
    
    knobs.forEach(knob => {
        let isDragging = false;
        let startY = 0;
        let startValue = 0;
        
        const updateKnob = () => {
            const value = parseFloat(knob.dataset.value);
            const min = parseFloat(knob.dataset.min);
            const max = parseFloat(knob.dataset.max);
            const normalized = (value - min) / (max - min);
            const rotation = normalized * 270 - 135;
            knob.style.transform = `rotate(${rotation}deg)`;
        };
        
        knob.addEventListener('mousedown', (e) => {
            isDragging = true;
            startY = e.clientY;
            startValue = parseFloat(knob.dataset.value);
            knob.style.boxShadow = '0 6px 12px rgba(0, 0, 0, 0.4)';
        });
        
        document.addEventListener('mousemove', (e) => {
            if (!isDragging) return;
            
            const min = parseFloat(knob.dataset.min);
            const max = parseFloat(knob.dataset.max);
            const deltaY = startY - e.clientY;
            const sensitivity = (max - min) / 100;
            let newValue = Math.min(max, Math.max(min, startValue + deltaY * sensitivity));
            
            knob.dataset.value = newValue;
            updateKnob();
            
            // Update value display
            const knobId = knob.id;
            const valueDisplay = document.getElementById(knobId.replace('-knob', '-value'));
            
            if (knobId === 'volume-knob') {
                valueDisplay.textContent = newValue.toFixed(1);
                updateAudioSetting('volume', newValue);
            } else if (knobId === 'attack-knob') {
                valueDisplay.textContent = newValue.toFixed(2) + 's';
                updateAudioSetting('attack', newValue);
            } else if (knobId === 'release-knob') {
                valueDisplay.textContent = newValue.toFixed(2) + 's';
                updateAudioSetting('release', newValue);
            } else if (knobId === 'filter-knob') {
                valueDisplay.textContent = Math.round(newValue) + 'Hz';
                updateAudioSetting('filterFreq', newValue);
            } else if (knobId === 'reverb-knob') {
                valueDisplay.textContent = newValue.toFixed(1);
                updateAudioSetting('reverb', newValue);
            }
        });
        
        document.addEventListener('mouseup', () => {
            if (isDragging) {
                isDragging = false;
                knob.style.boxShadow = '0 4px 6px rgba(0, 0, 0, 0.3)';
            }
        });
        
        updateKnob();
    });
}

// Keyboard Event Listeners
document.addEventListener('keydown', (event) => {
    if (['Space', 'Enter', 'Tab'].includes(event.code)) {
        event.preventDefault();
    }
    
    let key = event.key.toLowerCase();
    const keyCode = event.code.toLowerCase();
    
    if (keyCode === 'enter') key = 'Enter';
    if (keyCode === 'semicolon') key = ';';
    if (keyCode === 'quote') key = "'";
    if (keyCode === 'bracketright') key = ']';
    if (keyCode === 'backslash') key = '\\';
    
    const noteData = keyboardMap.get(key);
    if (noteData && !pressedKeys.has(key)) {
        pressedKeys.add(key);
        playNote(noteData.frequency, noteData.note);
        
        const keyElement = document.querySelector(`.key[data-key="${noteData.key}"]`);
        if (keyElement) {
            keyElement.classList.add('pressed');
        }
    }
});

document.addEventListener('keyup', (event) => {
    let key = event.key.toLowerCase();
    const keyCode = event.code.toLowerCase();
    
    if (keyCode === 'enter') key = 'Enter';
    if (keyCode === 'semicolon') key = ';';
    if (keyCode === 'quote') key = "'";
    if (keyCode === 'bracketright') key = ']';
    if (keyCode === 'backslash') key = '\\';
    
    const noteData = keyboardMap.get(key);
    if (noteData && pressedKeys.has(key)) {
        pressedKeys.delete(key);
        stopNote(noteData.note);
        
        const keyElement = document.querySelector(`.key[data-key="${noteData.key}"]`);
        if (keyElement) {
            keyElement.classList.remove('pressed');
        }
    }
});

// Button Event Listeners
document.getElementById('init-audio').addEventListener('click', initializeAudio);

document.getElementById('piano-mode').addEventListener('click', () => {
    stopAllNotes();
    soundMode = 'piano';
    document.getElementById('piano-mode').classList.add('active');
    document.getElementById('synth-mode').classList.remove('active');
    document.getElementById('waveform-controls').style.display = 'none';
    document.getElementById('piano-info').style.display = 'block';
});

document.getElementById('synth-mode').addEventListener('click', () => {
    stopAllNotes();
    soundMode = 'oscillator';
    document.getElementById('synth-mode').classList.add('active');
    document.getElementById('piano-mode').classList.remove('active');
    document.getElementById('waveform-controls').style.display = 'flex';
    document.getElementById('piano-info').style.display = 'none';
});

document.getElementById('stop-all').addEventListener('click', emergencyStop);

// Waveform buttons
document.querySelectorAll('.btn-waveform').forEach(btn => {
    btn.addEventListener('click', () => {
        waveform = btn.dataset.wave;
        document.querySelectorAll('.btn-waveform').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
    });
});

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    initPiano();
    initKnobs();
});
