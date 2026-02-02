// Configuration PDF.js
pdfjsLib.GlobalWorkerOptions.workerSrc = 
    "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

// Variables globales
const pdfCanvas = document.getElementById("pdfCanvas");
const ctx = pdfCanvas.getContext("2d");
const signatureLayer = document.getElementById("signatureLayer");
let pdfDoc = null;
let pageNum = 1;
let scale = 1.5;
let originalPdfBytes = null;
let currentScale = 1.0;

// ================= UPLOAD PDF =================
document.getElementById('pdfUpload').addEventListener('change', async e => {
    const file = e.target.files[0];
    if (!file) return;

    // Afficher le loading
    showLoading(true);
    
    try {
        // Stocker le PDF original
        originalPdfBytes = await file.arrayBuffer();
        
        // Afficher les infos du fichier
        document.getElementById('fileName').textContent = file.name;
        document.getElementById('fileSize').textContent = formatFileSize(file.size);
        document.getElementById('fileInfo').classList.add('show');
        
        // Mettre à jour le titre
        document.getElementById('viewerTitle').innerHTML = 
            `<i class="fas fa-file-pdf"></i><span>${file.name}</span>`;
        
        // Charger le PDF pour visualisation
        pdfDoc = await pdfjsLib.getDocument({
            data: originalPdfBytes.slice(0)
        }).promise;
        
        pageNum = 1;
        await renderPage();
        
        // Activer la pagination
        document.getElementById('prevPage').disabled = false;
        document.getElementById('nextPage').disabled = false;
        
        // Activer les boutons de signature
        document.getElementById('drawBtn').disabled = false;
        document.getElementById('textBtn').disabled = false;
        
    } catch (error) {
        alert('Erreur lors du chargement du PDF. Vérifiez que le fichier est valide.');
        console.error('Erreur PDF:', error);
    } finally {
        showLoading(false);
    }
});

// Upload par drag & drop
const uploadLabel = document.getElementById('uploadLabel');
uploadLabel.addEventListener('dragover', (e) => {
    e.preventDefault();
    uploadLabel.style.borderColor = 'var(--primary)';
    uploadLabel.style.background = 'var(--surface-secondary)';
});

uploadLabel.addEventListener('dragleave', (e) => {
    e.preventDefault();
    uploadLabel.style.borderColor = '';
    uploadLabel.style.background = '';
});

uploadLabel.addEventListener('drop', (e) => {
    e.preventDefault();
    uploadLabel.style.borderColor = '';
    uploadLabel.style.background = '';
    
    const file = e.dataTransfer.files[0];
    if (file && file.type === 'application/pdf') {
        document.getElementById('pdfUpload').files = e.dataTransfer.files;
        document.getElementById('pdfUpload').dispatchEvent(new Event('change'));
    } else {
        alert('Veuillez déposer un fichier PDF valide.');
    }
});

// Format de la taille du fichier
function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// Fonction pour afficher/masquer le loading
function showLoading(show) {
    if (show) {
        document.getElementById('loadingOverlay').classList.add('show');
    } else {
        document.getElementById('loadingOverlay').classList.remove('show');
    }
}

// ================= RENDER PAGE =================
async function renderPage() {
    if (!pdfDoc) return;
    
    try {
        const page = await pdfDoc.getPage(pageNum);
        const viewport = page.getViewport({ scale });
        
        // Sauvegarder l'échelle actuelle
        currentScale = viewport.scale;
        
        pdfCanvas.width = viewport.width;
        pdfCanvas.height = viewport.height;
        
        // Ajuster la couche de signature à la même taille
        signatureLayer.style.width = viewport.width + 'px';
        signatureLayer.style.height = viewport.height + 'px';
        
        await page.render({
            canvasContext: ctx,
            viewport
        }).promise;
        
        document.getElementById('pageInfo').textContent = 
            `Page ${pageNum} / ${pdfDoc.numPages}`;
            
    } catch (error) {
        console.error('Erreur lors du rendu de la page:', error);
    }
}

// ================= PAGINATION =================
document.getElementById('prevPage').onclick = () => {
    if (pageNum > 1) {
        pageNum--;
        renderPage();
    }
};

document.getElementById('nextPage').onclick = () => {
    if (pdfDoc && pageNum < pdfDoc.numPages) {
        pageNum++;
        renderPage();
    }
};

// ================= SIGNATURE DESSINÉE =================
const drawModal = document.getElementById('drawModal');
const drawCanvas = document.getElementById('drawCanvas');
// CORRECTION: Ajouter willReadFrequently: true pour éviter l'avertissement
const dctx = drawCanvas.getContext('2d', { willReadFrequently: true });

// Initialisation correcte du canvas de dessin
function initDrawCanvas() {
    const container = drawCanvas.parentElement;
    const containerWidth = container.clientWidth;
    
    // Définir une taille fixe mais responsive
    drawCanvas.width = Math.min(containerWidth - 40, 400);
    drawCanvas.height = 200;
    
    // Styles de dessin - Signature réaliste
    dctx.strokeStyle = '#000000'; // Noir pour la signature
    dctx.lineWidth = 2;
    dctx.lineCap = 'round';
    dctx.lineJoin = 'round';
    dctx.fillStyle = 'white';
    dctx.fillRect(0, 0, drawCanvas.width, drawCanvas.height);
    
    // Effet de signature réaliste
    dctx.shadowColor = 'rgba(0, 0, 0, 0.3)';
    dctx.shadowBlur = 2;
    dctx.shadowOffsetX = 1;
    dctx.shadowOffsetY = 1;
}

// Variables pour le dessin avec effet de signature réaliste
let drawing = false;
let lastX = 0;
let lastY = 0;
let lastTime = 0;
let velocity = 0;
let drawingHistory = [];
let historyIndex = -1;

// Fonction pour obtenir l'épaisseur basée sur la vitesse (effet de signature réaliste)
function getLineWidth(vel) {
    // Plus la vitesse est faible, plus l'épaisseur est grande (comme un stylo)
    const minWidth = 1.5;
    const maxWidth = 4;
    return Math.max(minWidth, Math.min(maxWidth, maxWidth - vel * 10));
}

// Fonctions pour gérer l'historique du dessin
function saveDrawingState() {
    // Vérifier que le canvas a une taille valide
    if (drawCanvas.width === 0 || drawCanvas.height === 0) {
        console.error('Canvas de dessin non initialisé');
        return;
    }
    
    try {
        const state = dctx.getImageData(0, 0, drawCanvas.width, drawCanvas.height);
        drawingHistory = drawingHistory.slice(0, historyIndex + 1);
        drawingHistory.push(state);
        historyIndex++;
    } catch (error) {
        console.error('Erreur saveDrawingState:', error);
        // Réinitialiser le canvas si erreur
        initDrawCanvas();
    }
}

function clearDrawCanvas() {
    dctx.clearRect(0, 0, drawCanvas.width, drawCanvas.height);
    dctx.fillStyle = 'white';
    dctx.fillRect(0, 0, drawCanvas.width, drawCanvas.height);
    dctx.strokeStyle = '#000000'; // Réinitialiser en noir
    dctx.lineWidth = 2;
    dctx.shadowColor = 'rgba(0, 0, 0, 0.3)';
    dctx.shadowBlur = 2;
    dctx.shadowOffsetX = 1;
    dctx.shadowOffsetY = 1;
    drawingHistory = [];
    historyIndex = -1;
    saveDrawingState(); // Sauvegarder l'état vide
}

function undoDraw() {
    if (historyIndex > 0) {
        historyIndex--;
        dctx.putImageData(drawingHistory[historyIndex], 0, 0);
    } else if (historyIndex === 0) {
        historyIndex = -1;
        clearDrawCanvas();
    }
}

function redoDraw() {
    if (historyIndex < drawingHistory.length - 1) {
        historyIndex++;
        dctx.putImageData(drawingHistory[historyIndex], 0, 0);
    }
}

// Gestion des événements de dessin (compatible mobile/desktop)
function setupDrawEvents() {
    // Empêcher le défilement sur mobile pendant le dessin
    function preventScroll(e) {
        if (drawing) {
            e.preventDefault();
            return false;
        }
    }
    
    // Fonction pour démarrer le dessin
    function startDrawing(e) {
        drawing = true;
        const rect = drawCanvas.getBoundingClientRect();
        const clientX = e.clientX || e.touches[0].clientX;
        const clientY = e.clientY || e.touches[0].clientY;
        
        lastX = clientX - rect.left;
        lastY = clientY - rect.top;
        lastTime = Date.now();
        velocity = 0;
        
        // Empêcher le défilement sur mobile
        document.body.classList.add('no-scroll');
        
        dctx.beginPath();
        dctx.moveTo(lastX, lastY);
        saveDrawingState();
        
        // Dessiner un point initial
        dctx.lineWidth = getLineWidth(0);
        dctx.lineTo(lastX, lastY);
        dctx.stroke();
        dctx.beginPath();
        dctx.moveTo(lastX, lastY);
    }
    
    // Fonction pour continuer le dessin
    function draw(e) {
        if (!drawing) return;
        
        const rect = drawCanvas.getBoundingClientRect();
        const clientX = e.clientX || (e.touches && e.touches[0].clientX);
        const clientY = e.clientY || (e.touches && e.touches[0].clientY);
        
        if (!clientX || !clientY) return;
        
        const x = clientX - rect.left;
        const y = clientY - rect.top;
        
        // Calculer la vitesse pour l'effet de signature réaliste
        const currentTime = Date.now();
        const timeDiff = currentTime - lastTime;
        if (timeDiff > 0) {
            const dx = x - lastX;
            const dy = y - lastY;
            const distance = Math.sqrt(dx * dx + dy * dy);
            velocity = distance / timeDiff;
        }
        
        // Ajuster l'épaisseur selon la vitesse
        dctx.lineWidth = getLineWidth(velocity);
        
        dctx.lineTo(x, y);
        dctx.stroke();
        
        lastX = x;
        lastY = y;
        lastTime = currentTime;
    }
    
    // Fonction pour arrêter le dessin
    function stopDrawing() {
        if (drawing) {
            drawing = false;
            document.body.classList.remove('no-scroll');
        }
    }
    
    // Événements tactiles (mobile) - Empêcher complètement le défilement
    drawCanvas.addEventListener('touchstart', (e) => {
        e.preventDefault();
        startDrawing(e);
    }, { passive: false });
    
    drawCanvas.addEventListener('touchmove', (e) => {
        if (!drawing) return;
        e.preventDefault();
        draw(e);
    }, { passive: false });
    
    drawCanvas.addEventListener('touchend', (e) => {
        e.preventDefault();
        stopDrawing();
    }, { passive: false });
    
    // Empêcher le zoom avec deux doigts
    drawCanvas.addEventListener('gesturestart', (e) => {
        e.preventDefault();
    });
    
    drawCanvas.addEventListener('gesturechange', (e) => {
        e.preventDefault();
    });
    
    // Événements souris (desktop)
    drawCanvas.addEventListener('mousedown', startDrawing);
    drawCanvas.addEventListener('mousemove', draw);
    drawCanvas.addEventListener('mouseup', stopDrawing);
    drawCanvas.addEventListener('mouseleave', stopDrawing);
}

// Ouvrir le modal de dessin
document.getElementById('drawBtn').onclick = () => {
    if (!pdfDoc) {
        alert('Veuillez d\'abord charger un PDF.');
        return;
    }
    
    drawModal.classList.add('show');
    // Réinitialiser le canvas de dessin
    setTimeout(() => {
        initDrawCanvas();
        setupDrawEvents();
        clearDrawCanvas();
    }, 10);
};

// Sauvegarder le dessin
document.getElementById('saveDraw').onclick = () => {
    // Vérifier qu'il y a un dessin
    const hasDrawing = drawingHistory.length > 1 || 
        (drawingHistory.length === 1 && 
         !isCanvasEmpty(drawingHistory[0]));
    
    if (!hasDrawing) {
        alert('Veuillez dessiner une signature avant de continuer.');
        return;
    }
    
    try {
        // Créer une image à partir du canvas avec un fond transparent
        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = drawCanvas.width;
        tempCanvas.height = drawCanvas.height;
        const tempCtx = tempCanvas.getContext('2d');
        
        // Rendre le fond transparent et la signature en noir
        tempCtx.clearRect(0, 0, tempCanvas.width, tempCanvas.height);
        tempCtx.drawImage(drawCanvas, 0, 0);
        
        // Convertir en image noir sur transparent
        const imageData = tempCtx.getImageData(0, 0, tempCanvas.width, tempCanvas.height);
        const data = imageData.data;
        
        for (let i = 0; i < data.length; i += 4) {
            // Garder uniquement les pixels sombres (la signature)
            const brightness = (data[i] + data[i + 1] + data[i + 2]) / 3;
            if (brightness < 240) { // Si c'est sombre (la signature)
                data[i] = 0;     // R
                data[i + 1] = 0; // G
                data[i + 2] = 0; // B
                data[i + 3] = 255; // Alpha complet
            } else {
                data[i + 3] = 0; // Transparent
            }
        }
        
        tempCtx.putImageData(imageData, 0, 0);
        
        const img = new Image();
        img.src = tempCanvas.toDataURL('image/png');
        img.classList.add('signature-drawn');
        
        img.onload = () => {
            addSignature(img);
            drawModal.classList.remove('show');
            clearDrawCanvas();
            document.body.classList.remove('no-scroll');
        };
        
        img.onerror = () => {
            alert('Erreur lors de la création de l\'image de signature.');
            document.body.classList.remove('no-scroll');
        };
    } catch (error) {
        console.error('Erreur saveDraw:', error);
        alert('Erreur lors de la sauvegarde de la signature.');
        document.body.classList.remove('no-scroll');
    }
};

// Vérifier si le canvas est vide
function isCanvasEmpty(imageData) {
    const data = imageData.data;
    for (let i = 3; i < data.length; i += 4) {
        if (data[i] !== 0) return false; // Pixel non transparent
    }
    return true;
}

// Effacer le canvas
document.getElementById('clearDraw').onclick = () => {
    clearDrawCanvas();
    document.body.classList.remove('no-scroll');
};

// Annuler
document.getElementById('undoDraw').onclick = undoDraw;

// Rétablir
document.getElementById('redoDraw').onclick = redoDraw;

// ================= SIGNATURE TEXTE =================
const textModal = document.getElementById('textModal');

document.getElementById('textBtn').onclick = () => {
    if (!pdfDoc) {
        alert('Veuillez d\'abord charger un PDF.');
        return;
    }
    textModal.classList.add('show');
    document.getElementById('signatureText').focus();
};

document.getElementById('saveText').onclick = () => {
    const text = document.getElementById('signatureText').value.trim();
    if (!text) {
        alert('Veuillez saisir votre signature.');
        return;
    }
    
    const span = document.createElement('span');
    span.textContent = text;
    span.classList.add('signature-text');
    span.style.fontFamily = "'Dancing Script', cursive";
    span.style.color = '#000000'; // Noir pour la signature texte
    span.style.fontWeight = '700';
    
    addSignature(span);
    
    document.getElementById('signatureText').value = '';
    textModal.classList.remove('show');
};

// ================= AJOUT ET GESTION DES SIGNATURES =================
function addSignature(content) {
    const box = document.createElement('div');
    box.className = 'signature';
    
    // Position initiale au centre de la zone de signature
    const layerRect = signatureLayer.getBoundingClientRect();
    const boxWidth = 150;
    const boxHeight = 60;
    
    box.style.left = (layerRect.width / 2 - boxWidth / 2) + 'px';
    box.style.top = (layerRect.height / 2 - boxHeight / 2) + 'px';
    box.style.width = boxWidth + 'px';
    box.style.height = boxHeight + 'px';
    
    if (content.tagName === 'IMG') {
        content.style.width = '100%';
        content.style.height = '100%';
        content.style.objectFit = 'contain';
        content.style.pointerEvents = 'none';
        content.classList.add('signature-drawn');
    } else {
        content.style.fontSize = '32px';
        content.style.display = 'flex';
        content.style.alignItems = 'center';
        content.style.justifyContent = 'center';
        content.style.color = '#000000'; // Noir pour la signature texte
        content.style.pointerEvents = 'none';
        content.style.fontFamily = "'Dancing Script', cursive";
    }
    
    box.appendChild(content);
    
    // Ajouter un bouton pour supprimer
    const deleteBtn = document.createElement('button');
    deleteBtn.innerHTML = '<i class="fas fa-times"></i>';
    deleteBtn.style.position = 'absolute';
    deleteBtn.style.top = '-10px';
    deleteBtn.style.right = '-10px';
    deleteBtn.style.width = '24px';
    deleteBtn.style.height = '24px';
    deleteBtn.style.background = '#ef4444';
    deleteBtn.style.color = 'white';
    deleteBtn.style.border = 'none';
    deleteBtn.style.borderRadius = '50%';
    deleteBtn.style.cursor = 'pointer';
    deleteBtn.style.display = 'flex';
    deleteBtn.style.alignItems = 'center';
    deleteBtn.style.justifyContent = 'center';
    deleteBtn.style.fontSize = '12px';
    deleteBtn.style.zIndex = '12';
    deleteBtn.title = 'Supprimer';
    
    deleteBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        box.remove();
    });
    
    box.appendChild(deleteBtn);
    
    // Handle pour redimensionner
    const handle = document.createElement('div');
    handle.className = 'resize-handle';
    box.appendChild(handle);
    
    signatureLayer.appendChild(box);
    
    // DRAG
    let offsetX, offsetY;
    let isDragging = false;
    
    box.addEventListener('pointerdown', e => {
        if (e.target === handle || e.target === deleteBtn) return;
        
        isDragging = true;
        const rect = box.getBoundingClientRect();
        offsetX = e.clientX - rect.left;
        offsetY = e.clientY - rect.top;
        
        box.style.cursor = 'grabbing';
        box.style.zIndex = '100';
        
        document.addEventListener('pointermove', onDrag);
        document.addEventListener('pointerup', onDragEnd);
    });
    
    function onDrag(e) {
        if (!isDragging) return;
        
        const canvasRect = signatureLayer.getBoundingClientRect();
        let newX = e.clientX - canvasRect.left - offsetX;
        let newY = e.clientY - canvasRect.top - offsetY;
        
        // Garder dans les limites
        const minX = 0;
        const minY = 0;
        const maxX = canvasRect.width - box.offsetWidth;
        const maxY = canvasRect.height - box.offsetHeight;
        
        newX = Math.max(minX, Math.min(newX, maxX));
        newY = Math.max(minY, Math.min(newY, maxY));
        
        box.style.left = newX + 'px';
        box.style.top = newY + 'px';
    }
    
    function onDragEnd() {
        isDragging = false;
        box.style.cursor = '';
        box.style.zIndex = '';
        document.removeEventListener('pointermove', onDrag);
        document.removeEventListener('pointerup', onDragEnd);
    }
    
    // RESIZE
    handle.addEventListener('pointerdown', e => {
        e.stopPropagation();
        e.preventDefault();
        
        const startX = e.clientX;
        const startY = e.clientY;
        const startWidth = box.offsetWidth;
        const startHeight = box.offsetHeight;
        const minSize = 50;
        
        function onResize(e) {
            e.preventDefault();
            const newWidth = Math.max(minSize, startWidth + (e.clientX - startX));
            const newHeight = Math.max(minSize, startHeight + (e.clientY - startY));
            
            box.style.width = newWidth + 'px';
            box.style.height = newHeight + 'px';
            
            // Ajuster la taille de la police pour le texte
            if (box.querySelector('span')) {
                box.querySelector('span').style.fontSize = (newHeight * 0.5) + 'px';
            }
        }
        
        function onResizeEnd(e) {
            e.preventDefault();
            document.removeEventListener('pointermove', onResize);
            document.removeEventListener('pointerup', onResizeEnd);
        }
        
        document.addEventListener('pointermove', onResize);
        document.addEventListener('pointerup', onResizeEnd);
    });
}

// ================= TÉLÉCHARGEMENT PDF =================
document.getElementById('downloadBtn').onclick = async () => {
    if (!originalPdfBytes) {
        alert('Veuillez d\'abord charger un PDF.');
        return;
    }
    
    const signatures = document.querySelectorAll('.signature');
    if (signatures.length === 0) {
        alert('Veuillez ajouter au moins une signature avant de télécharger.');
        return;
    }
    
    showLoading(true);
    
    try {
        // Charger le PDF avec pdf-lib
        const pdfLibDoc = await PDFLib.PDFDocument.load(originalPdfBytes.slice(0));
        
        // Pour chaque page avec des signatures (actuellement seulement la page courante)
        const page = pdfLibDoc.getPages()[pageNum - 1];
        const canvasRect = pdfCanvas.getBoundingClientRect();
        
        // Pour chaque signature
        for (const sig of signatures) {
            const rect = sig.getBoundingClientRect();
            
            // Calculer la position relative sur le PDF
            const x = (rect.left - canvasRect.left) * page.getWidth() / canvasRect.width;
            const y = page.getHeight() - 
                (rect.top - canvasRect.top + rect.height) * 
                page.getHeight() / canvasRect.height;
            
            const width = rect.width * page.getWidth() / canvasRect.width;
            const height = rect.height * page.getHeight() / canvasRect.height;
            
            if (sig.querySelector('img')) {
                const img = sig.querySelector('img');
                try {
                    // Convertir l'image en PNG base64
                    const imgData = img.src;
                    if (!imgData.startsWith('data:image/png')) {
                        throw new Error('Format d\'image non supporté');
                    }
                    
                    const pngBytes = await fetch(imgData).then(res => res.arrayBuffer());
                    const pngImage = await pdfLibDoc.embedPng(pngBytes);
                    
                    page.drawImage(pngImage, {
                        x,
                        y,
                        width,
                        height
                    });
                } catch (imgError) {
                    console.error('Erreur avec l\'image de signature:', imgError);
                    // Si l'image échoue, utiliser un rectangle à la place
                    page.drawRectangle({
                        x,
                        y,
                        width,
                        height,
                        color: PDFLib.rgb(0, 0, 0),
                        borderColor: PDFLib.rgb(0.8, 0, 0),
                        borderWidth: 1,
                    });
                }
            } else if (sig.querySelector('span')) {
                const text = sig.querySelector('span').textContent;
                const fontSize = Math.max(8, height * 0.4); // Taille de police proportionnelle
                
                try {
                    // Essayer d'utiliser une police cursive
                    page.drawText(text, {
                        x,
                        y: y + height * 0.1, // Ajustement vertical
                        size: fontSize,
                        color: PDFLib.rgb(0, 0, 0), // Noir pour le texte
                        font: await pdfLibDoc.embedFont(PDFLib.StandardFonts.Helvetica),
                    });
                } catch (textError) {
                    console.error('Erreur avec le texte de signature:', textError);
                }
            }
        }
        
        // Sauvegarder et télécharger
        const pdfBytes = await pdfLibDoc.save();
        const blob = new Blob([pdfBytes], { type: 'application/pdf' });
        
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `nexus-pdf-signe-${new Date().getTime()}.pdf`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        URL.revokeObjectURL(link.href);
        
    } catch (error) {
        console.error('Erreur lors du téléchargement:', error);
        alert('Erreur lors de la génération du PDF signé. Veuillez réessayer.');
    } finally {
        showLoading(false);
    }
};

// ================= FERMETURE DES MODALS =================
document.querySelectorAll('.close').forEach(btn => {
    btn.onclick = () => {
        document.querySelectorAll('.modal').forEach(modal => {
            modal.classList.remove('show');
        });
        // Réactiver le défilement sur mobile
        document.body.classList.remove('no-scroll');
    };
});

// Fermer les modals avec ESC
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        document.querySelectorAll('.modal').forEach(modal => {
            modal.classList.remove('show');
        });
        document.body.classList.remove('no-scroll');
    }
});

// Fermer les modals en cliquant à l'extérieur
document.querySelectorAll('.modal').forEach(modal => {
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.classList.remove('show');
            document.body.classList.remove('no-scroll');
        }
    });
});

// Initialisation au chargement de la page
document.addEventListener('DOMContentLoaded', () => {
    // Initialiser le canvas de dessin
    setTimeout(() => {
        initDrawCanvas();
        setupDrawEvents();
        clearDrawCanvas();
    }, 100);
    
    // Désactiver les boutons de signature tant qu'aucun PDF n'est chargé
    document.getElementById('drawBtn').disabled = true;
    document.getElementById('textBtn').disabled = true;
    document.getElementById('downloadBtn').disabled = true;
    
    // Activer le bouton télécharger seulement si des signatures existent
    const observer = new MutationObserver(() => {
        const hasSignatures = document.querySelectorAll('.signature').length > 0;
        document.getElementById('downloadBtn').disabled = !hasSignatures;
    });
    
    observer.observe(signatureLayer, { childList: true, subtree: true });
});

// Empêcher le zoom sur double-tap sur mobile
let lastTouchEnd = 0;
document.addEventListener('touchend', function(event) {
    const now = (new Date()).getTime();
    if (now - lastTouchEnd <= 300) {
        event.preventDefault();
    }
    lastTouchEnd = now;
}, { passive: false });

// Empêcher le défilement sur mobile pendant le dessin
document.addEventListener('touchmove', function(e) {
    if (drawing) {
        e.preventDefault();
    }
}, { passive: false });