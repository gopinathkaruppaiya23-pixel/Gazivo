// Runs beside the page and passes on the sound from the microphone in small pieces
registerProcessor('ear',class extends AudioWorkletProcessor{process(i){const c=i[0]?.[0];if(c)this.port.postMessage(c.slice(0));return true}});
