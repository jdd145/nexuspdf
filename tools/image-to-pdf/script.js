class ImageToPDFConverter {
    constructor() {
        this.images = [];
        this.currentSortable = null;
        
        this.initializeElements();
        this.bindEvents();
        this.updateFileCount();
    }
    
    initializeElements() {
        // Éléments DOM
        this.dropZone = document.getElementById('dropZone');
        this.fileInput = document.getElementById('fileInput');
        this.imagesList = document.getElementById('imagesList');
        this.clearAllBtn = document.getElementById('clearAll');
        this.reorderBtn = document.getElementById('reorderBtn');
        this.convertBtn = document.getElementById('convertBtn');
        this.fileCount = document.getElementById('fileCount');
        
        // Options
        this.pageFormat = document.getElementById('pageFormat');
        this.customOptions = document.getElementById('customOptions');
        this.customWidth = document.getElementById('customWidth');
        this.customHeight = document.getElementById('customHeight');
        this.marginSlider = document.getElementById('marginSlider');
        this.marginValue = document.getElementById('marginValue');
        this.qualitySlider = document.getElementById('qualitySlider');
        this.qualityValue = document.getElementById('qualityValue');
        
        // Initialiser les valeurs
        this.updateSliderValues();
    }
    
    bindEvents() {
        // Gestion du drop
        this.dropZone.addEventListener('click', () => this.fileInput.click());
        this.dropZone.addEventListener('dragover', (e) => this.handleDragOver(e));
        this.dropZone.addEventListener('dragleave', (e) => this.handleDragLeave(e));
        this.dropZone.addEventListener('drop', (e) => this.handleDrop(e));
        
        // Gestion du sélecteur de fichiers
        this.fileInput.addEventListener('change', (e) => this.handleFileSelect(e));
        
        // Boutons
        this.clearAllBtn.addEventListener('click', () => this.clearAllImages());
        this.reorderBtn.addEventListener('click', () => this.toggleReorder());
        this.convertBtn.addEventListener('click', () => this.convertToPDF());
        
        // Options
        this.pageFormat.addEventListener('change', (e) => this.handlePageFormatChange(e));
        this.marginSlider.addEventListener('input', () => this.updateSliderValues());
        this.qualitySlider.addEventListener('input', () => this.updateSliderValues());
        
        // Champs personnalisés
        this.customWidth.addEventListener('change', () => this.validateCustomDimensions());
        this.customHeight.addEventListener('change', () => this.validateCustomDimensions());
    }
    
    handleDragOver(e) {
        e.preventDefault();
        this.dropZone.classList.add('dragover');
    }
    
    handleDragLeave(e) {
        e.preventDefault();
        this.dropZone.classList.remove('dragover');
    }
    
    async handleDrop(e) {
        e.preventDefault();
        this.dropZone.classList.remove('dragover');
        
        const files = Array.from(e.dataTransfer.files);
        await this.processFiles(files);
    }
    
    async handleFileSelect(e) {
        const files = Array.from(e.target.files);
        await this.processFiles(files);
        this.fileInput.value = '';
    }
    
    async processFiles(files) {
        const imageFiles = files.filter(file => file.type.startsWith('image/'));
        
        for (const file of imageFiles) {
            try {
                const imageData = await this.readFileAsDataURL(file);
                this.images.push({
                    id: Date.now() + Math.random(),
                    file: file,
                    name: file.name,
                    size: this.formatFileSize(file.size),
                    dataUrl: imageData,
                    preview: await this.createImagePreview(imageData)
                });
            } catch (error) {
                console.error('Erreur lors du traitement de l\'image:', error);
                alert(`Erreur avec le fichier ${file.name}: format non supporté ou fichier corrompu`);
            }
        }
        
        this.updateFileCount();
        this.renderImagesList();
        this.updateConvertButton();
    }
    
    readFileAsDataURL(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => resolve(e.target.result);
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });
    }
    
    createImagePreview(dataUrl) {
        return new Promise((resolve) => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                const ctx = canvas.getContext('2d');
                
                // Créer une miniature
                const maxSize = 60;
                let width = img.width;
                let height = img.height;
                
                if (width > height) {
                    height = (height * maxSize) / width;
                    width = maxSize;
                } else {
                    width = (width * maxSize) / height;
                    height = maxSize;
                }
                
                canvas.width = width;
                canvas.height = height;
                ctx.drawImage(img, 0, 0, width, height);
                
                resolve(canvas.toDataURL('image/jpeg', 0.8));
            };
            img.src = dataUrl;
        });
    }
    
    renderImagesList() {
        this.imagesList.innerHTML = '';
        
        this.images.forEach((image, index) => {
            const imageItem = document.createElement('div');
            imageItem.className = 'image-item';
            imageItem.setAttribute('data-id', image.id);
            imageItem.setAttribute('draggable', 'true');
            
            imageItem.innerHTML = `
                <img src="${image.preview}" alt="Preview" class="image-preview">
                <div class="image-info">
                    <div class="image-name">${image.name}</div>
                    <div class="image-size">${image.size}</div>
                </div>
                <div class="image-actions">
                    <button class="image-action-btn move" title="Déplacer">
                        <i class="fas fa-arrows-alt"></i>
                    </button>
                    <button class="image-action-btn delete" title="Supprimer" data-index="${index}">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
            `;
            
            this.imagesList.appendChild(imageItem);
        });
        
        this.bindImageEvents();
        this.initializeSortable();
    }
    
    bindImageEvents() {
        document.querySelectorAll('.image-action-btn.delete').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const index = parseInt(e.currentTarget.getAttribute('data-index'));
                this.removeImage(index);
            });
        });
    }
    
    initializeSortable() {
        if (this.currentSortable) {
            this.currentSortable.destroy();
        }
        
        const imagesList = this.imagesList;
        
        if (typeof Sortable !== 'undefined') {
            this.currentSortable = Sortable.create(imagesList, {
                animation: 150,
                ghostClass: 'sortable-ghost',
                onEnd: (evt) => {
                    // Mettre à jour l'ordre des images
                    const reorderedImages = [];
                    const items = Array.from(imagesList.children);
                    
                    items.forEach(item => {
                        const id = item.getAttribute('data-id');
                        const image = this.images.find(img => img.id.toString() === id);
                        if (image) {
                            reorderedImages.push(image);
                        }
                    });
                    
                    this.images = reorderedImages;
                }
            });
        }
    }
    
    removeImage(index) {
        this.images.splice(index, 1);
        this.updateFileCount();
        this.renderImagesList();
        this.updateConvertButton();
    }
    
    clearAllImages() {
        if (this.images.length > 0) {
            if (confirm('Voulez-vous vraiment supprimer toutes les images ?')) {
                this.images = [];
                this.updateFileCount();
                this.renderImagesList();
                this.updateConvertButton();
            }
        }
    }
    
    toggleReorder() {
        const isActive = this.reorderBtn.classList.toggle('active');
        
        if (isActive) {
            this.reorderBtn.innerHTML = '<i class="fas fa-check"></i> Terminer';
            this.reorderBtn.classList.add('primary');
            this.initializeSortable();
        } else {
            this.reorderBtn.innerHTML = '<i class="fas fa-sort"></i> Réorganiser';
            this.reorderBtn.classList.remove('primary');
        }
    }
    
    updateFileCount() {
        const count = this.images.length;
        this.fileCount.textContent = `${count} image${count !== 1 ? 's' : ''}`;
        this.fileCount.style.background = count > 0 ? 'var(--secondary)' : 'var(--text-secondary)';
    }
    
    updateConvertButton() {
        this.convertBtn.disabled = this.images.length === 0;
    }
    
    updateSliderValues() {
        this.marginValue.textContent = `${this.marginSlider.value} mm`;
        const qualityPercent = Math.round(this.qualitySlider.value * 100);
        this.qualityValue.textContent = `${qualityPercent}%`;
    }
    
    handlePageFormatChange(e) {
        const format = e.target.value;
        
        if (format === 'custom') {
            this.customOptions.style.display = 'block';
        } else {
            this.customOptions.style.display = 'none';
            
            // Définir les dimensions par défaut
            const dimensions = {
                'a4': [210, 297],
                'letter': [215.9, 279.4],
                'a3': [297, 420],
                'legal': [215.9, 355.6]
            };
            
            if (dimensions[format]) {
                this.customWidth.value = dimensions[format][0];
                this.customHeight.value = dimensions[format][1];
            }
        }
    }
    
    validateCustomDimensions() {
        let width = parseFloat(this.customWidth.value);
        let height = parseFloat(this.customHeight.value);
        
        if (width < 50) width = 50;
        if (width > 1000) width = 1000;
        if (height < 50) height = 50;
        if (height > 1000) height = 1000;
        
        this.customWidth.value = width;
        this.customHeight.value = height;
    }
    
    getPageDimensions() {
        const format = this.pageFormat.value;
        
        if (format === 'custom') {
            return [
                parseFloat(this.customWidth.value),
                parseFloat(this.customHeight.value)
            ];
        }
        
        const dimensions = {
            'a4': [210, 297],
            'letter': [215.9, 279.4],
            'a3': [297, 420],
            'legal': [215.9, 355.6]
        };
        
        return dimensions[format] || dimensions.a4;
    }
    
    async convertToPDF() {
        if (this.images.length === 0) return;
        
        // Désactiver le bouton et montrer le loader
        const convertBtn = this.convertBtn;
        const btnText = convertBtn.querySelector('.btn-text');
        const btnLoading = convertBtn.querySelector('.btn-loading');
        
        btnText.style.display = 'none';
        btnLoading.style.display = 'flex';
        convertBtn.disabled = true;
        
        try {
            // Vérifier que jsPDF est disponible
            if (typeof jspdf === 'undefined') {
                throw new Error('La bibliothèque jsPDF n\'est pas chargée');
            }
            
            const { jsPDF } = window.jspdf;
            
            // Récupérer les options
            const orientation = document.querySelector('input[name="orientation"]:checked').value;
            const [pageWidth, pageHeight] = this.getPageDimensions();
            const margin = parseFloat(this.marginSlider.value);
            const quality = parseFloat(this.qualitySlider.value);
            const addPageNumbers = document.getElementById('addPageNumbers').checked;
            const addTimestamp = document.getElementById('addTimestamp').checked;
            const compressImages = document.getElementById('compressImages').checked;
            
            // Ajuster l'orientation
            let effectivePageWidth = pageWidth;
            let effectivePageHeight = pageHeight;
            
            if (orientation === 'landscape') {
                [effectivePageWidth, effectivePageHeight] = [pageHeight, pageWidth];
            } else if (orientation === 'auto') {
                // Auto orientation basée sur la première image
                if (this.images.length > 0) {
                    const firstImage = this.images[0];
                    const img = await this.loadImage(firstImage.dataUrl);
                    if (img.width > img.height) {
                        [effectivePageWidth, effectivePageHeight] = [pageHeight, pageWidth];
                    }
                }
            }
            
            // Créer le PDF
            const pdf = new jsPDF({
                orientation: effectivePageWidth > effectivePageHeight ? 'landscape' : 'portrait',
                unit: 'mm',
                format: [effectivePageWidth, effectivePageHeight]
            });
            
            // Zone utilisable pour les images
            const usableWidth = effectivePageWidth - (2 * margin);
            const usableHeight = effectivePageHeight - (2 * margin);
            
            // Convertir chaque image
            for (let i = 0; i < this.images.length; i++) {
                const image = this.images[i];
                
                // Ajouter une nouvelle page si ce n'est pas la première image
                if (i > 0) {
                    pdf.addPage();
                }
                
                const img = await this.loadImage(image.dataUrl);
                
                // Calculer les dimensions pour s'adapter à la page
                let imgWidth = img.width;
                let imgHeight = img.height;
                
                // Convertir pixels en mm (approximatif: 96 DPI = 3.78 pixels/mm)
                const pixelsPerMm = 3.78;
                imgWidth = imgWidth / pixelsPerMm;
                imgHeight = imgHeight / pixelsPerMm;
                
                // Ajuster pour tenir dans la zone utilisable
                if (imgWidth > usableWidth || imgHeight > usableHeight) {
                    const widthRatio = usableWidth / imgWidth;
                    const heightRatio = usableHeight / imgHeight;
                    const ratio = Math.min(widthRatio, heightRatio);
                    
                    imgWidth *= ratio;
                    imgHeight *= ratio;
                }
                
                // Centrer l'image
                const x = margin + (usableWidth - imgWidth) / 2;
                const y = margin + (usableHeight - imgHeight) / 2;
                
                // Déterminer le format d'image
                let imageFormat = 'JPEG';
                if (image.file.type.includes('png')) {
                    imageFormat = 'PNG';
                } else if (image.file.type.includes('webp')) {
                    // jsPDF ne supporte pas WebP directement, convertir en PNG
                    imageFormat = 'PNG';
                    // Note: Nous utilisons déjà dataURL qui fonctionne
                }
                
                // Ajouter l'image au PDF
                pdf.addImage(
                    image.dataUrl,
                    imageFormat,
                    x, y,
                    imgWidth, imgHeight,
                    null,
                    'FAST'
                );
                
                // Ajouter le numéro de page
                if (addPageNumbers) {
                    pdf.setFontSize(10);
                    pdf.setTextColor(128);
                    pdf.text(
                        `Page ${i + 1}`,
                        effectivePageWidth / 2,
                        effectivePageHeight - margin / 2,
                        { align: 'center' }
                    );
                }
            }
            
            // Ajouter un horodatage si demandé
            if (addTimestamp) {
                const now = new Date();
                const timestamp = now.toLocaleString('fr-FR');
                pdf.setFontSize(8);
                pdf.setTextColor(150);
                pdf.text(
                    `Généré le ${timestamp} avec NexusPDF`,
                    margin,
                    effectivePageHeight - margin / 2
                );
            }
            
            // Télécharger le PDF
            const fileName = `images-converties-${Date.now()}.pdf`;
            pdf.save(fileName);
            
            // Afficher un message de succès
            this.showSuccessMessage();
            
        } catch (error) {
            console.error('Erreur lors de la conversion:', error);
            alert(`Une erreur est survenue lors de la conversion: ${error.message}. Veuillez réessayer avec moins d'images ou des images plus petites.`);
        } finally {
            // Réactiver le bouton
            btnText.style.display = 'flex';
            btnLoading.style.display = 'none';
            convertBtn.disabled = this.images.length === 0;
        }
    }
    
    loadImage(dataUrl) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = (err) => {
                console.error('Erreur de chargement de l\'image:', err);
                reject(new Error('Impossible de charger l\'image'));
            };
            img.src = dataUrl;
        });
    }
    
    showSuccessMessage() {
        // Créer une notification
        const notification = document.createElement('div');
        notification.className = 'success-notification';
        notification.innerHTML = `
            <i class="fas fa-check-circle"></i>
            <div>
                <strong>Conversion réussie !</strong>
                <p>Votre PDF a été généré et téléchargé.</p>
            </div>
        `;
        
        // Style de la notification
        notification.style.cssText = `
            position: fixed;
            top: 100px;
            right: 20px;
            background: var(--secondary);
            color: white;
            padding: 1rem 1.5rem;
            border-radius: 8px;
            display: flex;
            align-items: center;
            gap: 1rem;
            box-shadow: 0 5px 15px rgba(0,0,0,0.2);
            z-index: 9999;
            animation: slideIn 0.3s ease;
        `;
        
        document.body.appendChild(notification);
        
        // Ajouter les animations CSS si elles n'existent pas déjà
        if (!document.querySelector('#notification-styles')) {
            const style = document.createElement('style');
            style.id = 'notification-styles';
            style.textContent = `
                @keyframes slideIn {
                    from { transform: translateX(100%); opacity: 0; }
                    to { transform: translateX(0); opacity: 1; }
                }
                @keyframes slideOut {
                    from { transform: translateX(0); opacity: 1; }
                    to { transform: translateX(100%); opacity: 0; }
                }
            `;
            document.head.appendChild(style);
        }
        
        // Supprimer après 3 secondes
        setTimeout(() => {
            notification.style.animation = 'slideOut 0.3s ease';
            setTimeout(() => notification.remove(), 300);
        }, 3000);
    }
    
    formatFileSize(bytes) {
        if (bytes === 0) return '0 Byte';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }
}

// Initialiser l'application lorsque la page est chargée
document.addEventListener('DOMContentLoaded', () => {
    // Charger Sortable.js si nécessaire
    if (typeof Sortable === 'undefined') {
        const script = document.createElement('script');
        script.src = 'https://cdnjs.cloudflare.com/ajax/libs/Sortable/1.14.0/Sortable.min.js';
        script.onload = () => {
            window.imageConverter = new ImageToPDFConverter();
        };
        document.head.appendChild(script);
    } else {
        window.imageConverter = new ImageToPDFConverter();
    }
});