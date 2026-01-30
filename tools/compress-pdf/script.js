class PDFCompressor {
    constructor() {
        this.pdfDoc = null;
        this.originalSizeBytes = 0;
        this.compressedSizeBytes = 0;
        this.compressedPdf = null;
        this.originalFile = null;
        this.compressionLevel = 'medium';
        this.compressionSettings = {
            low: { imageQuality: 0.9, dpi: 200, metadata: false, fonts: false },
            medium: { imageQuality: 0.7, dpi: 150, metadata: true, fonts: true },
            high: { imageQuality: 0.5, dpi: 100, metadata: true, fonts: true }
        };
        
        this.initialize();
    }
    
    initialize() {
        this.initializeElements();
        this.bindEvents();
        this.setupDragAndDrop();
    }
    
    initializeElements() {
        // Upload elements
        this.uploadZone = document.getElementById('uploadZone');
        this.uploadContent = document.getElementById('uploadContent');
        this.fileInfo = document.getElementById('fileInfo');
        this.pdfInput = document.getElementById('pdfInput');
        this.changeFile = document.getElementById('changeFile');
        this.fileName = document.getElementById('fileName');
        this.fileSizeElement = document.getElementById('fileSize');
        this.pages = document.getElementById('pages');
        this.quality = document.getElementById('quality');
        
        // Compression options
        this.compressBtn = document.getElementById('compressBtn');
        this.levelOptions = document.querySelectorAll('.level-option');
        this.compressImages = document.getElementById('compressImages');
        this.removeMetadata = document.getElementById('removeMetadata');
        this.downsampleImages = document.getElementById('downsampleImages');
        this.optimizeFonts = document.getElementById('optimizeFonts');
        this.imageQuality = document.getElementById('imageQuality');
        this.imageQualityValue = document.getElementById('imageQualityValue');
        this.imageDpi = document.getElementById('imageDpi');
        this.imageDpiValue = document.getElementById('imageDpiValue');
        
        // Results elements
        this.resultsContent = document.getElementById('resultsContent');
        this.compressionResults = document.getElementById('compressionResults');
        this.originalBar = document.getElementById('originalBar');
        this.compressedBar = document.getElementById('compressedBar');
        this.originalSizeDisplay = document.getElementById('originalSize');
        this.compressedSizeDisplay = document.getElementById('compressedSize');
        this.sizeReduction = document.getElementById('sizeReduction');
        this.savedSize = document.getElementById('savedSize');
        this.compressionTime = document.getElementById('compressionTime');
        this.downloadBtn = document.getElementById('downloadBtn');
        this.comparisonOriginal = document.getElementById('comparisonOriginal');
        this.comparisonCompressed = document.getElementById('comparisonCompressed');
        this.compressionRatio = document.getElementById('compressionRatio');
        this.estimatedQuality = document.getElementById('estimatedQuality');
    }
    
    bindEvents() {
        // File selection
        this.pdfInput.addEventListener('change', (e) => this.loadPDF(e));
        this.changeFile.addEventListener('click', () => this.resetFile());
        
        // Compression levels
        this.levelOptions.forEach(option => {
            option.addEventListener('click', (e) => this.selectCompressionLevel(e.currentTarget));
        });
        
        // Sliders
        this.imageQuality.addEventListener('input', () => this.updateImageQuality());
        this.imageDpi.addEventListener('input', () => this.updateImageDpi());
        
        // Compression button
        this.compressBtn.addEventListener('click', () => this.compressPDF());
        
        // Download button
        this.downloadBtn.addEventListener('click', () => this.downloadCompressedPDF());
        
        // Update compression button state based on file
        this.pdfInput.addEventListener('change', () => this.updateCompressButton());
    }
    
    setupDragAndDrop() {
        // Drag and drop events
        this.uploadZone.addEventListener('dragover', (e) => {
            e.preventDefault();
            this.uploadZone.classList.add('dragover');
        });
        
        this.uploadZone.addEventListener('dragleave', () => {
            this.uploadZone.classList.remove('dragover');
        });
        
        this.uploadZone.addEventListener('drop', (e) => {
            e.preventDefault();
            this.uploadZone.classList.remove('dragover');
            
            const files = e.dataTransfer.files;
            if (files.length > 0) {
                this.handlePDFFile(files[0]);
            }
        });
        
        // Click to upload
        this.uploadContent.addEventListener('click', () => {
            this.pdfInput.click();
        });
    }
    
    async loadPDF(event) {
        const file = event.target.files[0];
        if (!file) return;
        
        if (!file.type.includes('pdf')) {
            alert('Veuillez sélectionner un fichier PDF valide.');
            return;
        }
        
        if (file.size > 50 * 1024 * 1024) { // 50 MB limit
            alert('Le fichier est trop volumineux. Taille maximale: 50 Mo.');
            return;
        }
        
        await this.handlePDFFile(file);
    }
    
    async handlePDFFile(file) {
        this.showLoading('Chargement du PDF...');
        
        try {
            // Store file info
            this.originalFile = file;
            this.originalSizeBytes = file.size;
            
            // Load PDF for analysis
            const arrayBuffer = await file.arrayBuffer();
            const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
            this.pdfDoc = await loadingTask.promise;
            
            // Update UI
            this.updateFileInfo(file);
            this.updateCompressButton();
            
            // Show file info
            this.uploadContent.style.display = 'none';
            this.fileInfo.style.display = 'block';
            
            // Reset results
            this.hideResults();
            
        } catch (error) {
            console.error('Erreur lors du chargement du PDF:', error);
            alert('Impossible de charger le PDF. Vérifiez que le fichier est valide.');
            this.resetFile();
        } finally {
            this.hideLoading();
        }
    }
    
    updateFileInfo(file) {
        this.fileName.textContent = file.name;
        this.fileSizeElement.textContent = this.formatFileSize(file.size);
        this.pages.textContent = this.pdfDoc.numPages;
        
        // Update compression level based on file size
        if (file.size > 10 * 1024 * 1024) {
            this.selectCompressionLevel(document.querySelector('.level-option[data-level="high"]'));
        } else if (file.size > 5 * 1024 * 1024) {
            this.selectCompressionLevel(document.querySelector('.level-option[data-level="medium"]'));
        }
    }
    
    selectCompressionLevel(element) {
        // Remove active class from all levels
        this.levelOptions.forEach(opt => opt.classList.remove('active'));
        
        // Add active class to selected level
        element.classList.add('active');
        
        // Get compression level
        this.compressionLevel = element.getAttribute('data-level');
        
        // Update settings based on level
        const settings = this.compressionSettings[this.compressionLevel];
        
        // Update sliders
        this.imageQuality.value = settings.imageQuality * 100;
        this.updateImageQuality();
        
        this.imageDpi.value = settings.dpi;
        this.updateImageDpi();
        
        // Update checkboxes
        this.removeMetadata.checked = settings.metadata;
        this.optimizeFonts.checked = settings.fonts;
        
        // Update quality indicator
        const qualityLabels = {
            low: 'Haute',
            medium: 'Moyenne',
            high: 'Basse'
        };
        this.quality.textContent = qualityLabels[this.compressionLevel];
    }
    
    updateImageQuality() {
        const value = this.imageQuality.value;
        this.imageQualityValue.textContent = `${value}%`;
    }
    
    updateImageDpi() {
        const value = this.imageDpi.value;
        this.imageDpiValue.textContent = `${value} DPI`;
    }
    
    updateCompressButton() {
        this.compressBtn.disabled = !this.pdfDoc;
    }
    
    async compressPDF() {
        if (!this.pdfDoc) return;
        
        this.showLoading('Compression en cours...');
        const startTime = performance.now();
        
        try {
            // Get compression settings
            const quality = parseInt(this.imageQuality.value) / 100;
            const dpi = parseInt(this.imageDpi.value);
            const compressImages = this.compressImages.checked;
            const removeMetadata = this.removeMetadata.checked;
            const downsampleImages = this.downsampleImages.checked;
            
            // Create new PDF
            const { jsPDF } = window.jspdf;
            const pdf = new jsPDF();
            
            // Process each page
            for (let i = 1; i <= this.pdfDoc.numPages; i++) {
                const page = await this.pdfDoc.getPage(i);
                const viewport = page.getViewport({ scale: 1.0 });
                
                // Create canvas for page rendering
                const canvas = document.createElement('canvas');
                const context = canvas.getContext('2d');
                
                // Calculate scale based on DPI
                const scale = dpi / 72; // 72 is standard PDF DPI
                canvas.width = viewport.width * scale;
                canvas.height = viewport.height * scale;
                
                // Adjust viewport scale
                const renderViewport = page.getViewport({ scale });
                
                // Render page to canvas
                await page.render({
                    canvasContext: context,
                    viewport: renderViewport
                }).promise;
                
                // Convert canvas to image with compression
                let imageData;
                if (compressImages) {
                    // Compress image with quality setting
                    imageData = canvas.toDataURL('image/jpeg', quality);
                } else {
                    imageData = canvas.toDataURL('image/png');
                }
                
                // Add page to new PDF
                if (i > 1) {
                    pdf.addPage();
                }
                
                // Calculate dimensions for PDF (in mm)
                const pdfWidth = 210; // A4 width in mm
                const pdfHeight = (viewport.height / viewport.width) * pdfWidth;
                
                pdf.addImage(
                    imageData,
                    compressImages ? 'JPEG' : 'PNG',
                    0, 0,
                    pdfWidth, pdfHeight,
                    undefined,
                    'FAST'
                );
                
                // Update progress
                this.updateProgress(i, this.pdfDoc.numPages);
            }
            
            // Generate compressed PDF
            const compressedData = pdf.output('arraybuffer');
            this.compressedPdf = new Blob([compressedData], { type: 'application/pdf' });
            this.compressedSizeBytes = this.compressedPdf.size;
            
            // Calculate results
            const endTime = performance.now();
            const timeTaken = ((endTime - startTime) / 1000).toFixed(1);
            
            // Update UI with results
            this.updateResults(timeTaken);
            this.showResults();
            
        } catch (error) {
            console.error('Erreur lors de la compression:', error);
            alert('Une erreur est survenue lors de la compression du PDF.');
        } finally {
            this.hideLoading();
        }
    }
    
    updateProgress(current, total) {
        const percent = Math.round((current / total) * 100);
        const loadingText = document.querySelector('.loading span');
        if (loadingText) {
            loadingText.textContent = `Compression en cours... ${percent}%`;
        }
    }
    
    updateResults(timeTaken) {
        // Calculate reduction percentage
        const reduction = ((this.originalSizeBytes - this.compressedSizeBytes) / this.originalSizeBytes * 100).toFixed(1);
        const saved = this.originalSizeBytes - this.compressedSizeBytes;
        
        // Update chart bars
        const maxSize = Math.max(this.originalSizeBytes, this.compressedSizeBytes) * 1.1;
        const originalHeight = (this.originalSizeBytes / maxSize * 180) + 20;
        const compressedHeight = (this.compressedSizeBytes / maxSize * 180) + 20;
        
        this.originalBar.style.height = `${originalHeight}px`;
        this.compressedBar.style.height = `${compressedHeight}px`;
        
        // Update sizes display
        this.originalSizeDisplay.textContent = this.formatFileSize(this.originalSizeBytes);
        this.compressedSizeDisplay.textContent = this.formatFileSize(this.compressedSizeBytes);
        
        // Update stats
        this.sizeReduction.textContent = `${reduction}%`;
        this.savedSize.textContent = this.formatFileSize(saved);
        this.compressionTime.textContent = `${timeTaken}s`;
        
        // Update comparison table
        this.comparisonOriginal.textContent = this.formatFileSize(this.originalSizeBytes);
        this.comparisonCompressed.textContent = this.formatFileSize(this.compressedSizeBytes);
        this.compressionRatio.textContent = `${reduction}%`;
        
        // Estimate quality
        let qualityEstimate;
        if (reduction < 30) {
            qualityEstimate = 'Excellente';
        } else if (reduction < 60) {
            qualityEstimate = 'Bonne';
        } else {
            qualityEstimate = 'Moyenne';
        }
        this.estimatedQuality.textContent = qualityEstimate;
    }
    
    showResults() {
        this.compressionResults.style.display = 'block';
        const emptyResults = document.querySelector('.empty-results');
        if (emptyResults) {
            emptyResults.style.display = 'none';
        }
    }
    
    hideResults() {
        this.compressionResults.style.display = 'none';
        const emptyResults = document.querySelector('.empty-results');
        if (emptyResults) {
            emptyResults.style.display = 'block';
        }
    }
    
    downloadCompressedPDF() {
        if (!this.compressedPdf) return;
        
        // Create download link
        const url = URL.createObjectURL(this.compressedPdf);
        const a = document.createElement('a');
        a.href = url;
        
        // Generate filename
        const originalName = this.originalFile.name.replace('.pdf', '');
        a.download = `${originalName}_compresse.pdf`;
        
        // Trigger download
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        
        // Clean up
        URL.revokeObjectURL(url);
        
        // Show success message
        this.showSuccessMessage();
    }
    
    showSuccessMessage() {
        // Create notification
        const notification = document.createElement('div');
        notification.className = 'success-notification';
        notification.innerHTML = `
            <i class="fas fa-check-circle"></i>
            <div>
                <strong>Téléchargement terminé !</strong>
                <p>Votre PDF compressé a été téléchargé.</p>
            </div>
        `;
        
        // Style notification
        notification.style.cssText = `
            position: fixed;
            top: 100px;
            right: 20px;
            background: var(--success);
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
        
        // Add animation styles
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
        
        // Remove after 3 seconds
        setTimeout(() => {
            notification.style.animation = 'slideOut 0.3s ease';
            setTimeout(() => notification.remove(), 300);
        }, 3000);
    }
    
    resetFile() {
        this.pdfDoc = null;
        this.compressedPdf = null;
        this.originalFile = null;
        this.originalSizeBytes = 0;
        this.compressedSizeBytes = 0;
        
        // Reset UI
        this.uploadContent.style.display = 'block';
        this.fileInfo.style.display = 'none';
        this.compressBtn.disabled = true;
        this.pdfInput.value = '';
        this.hideResults();
    }
    
    showLoading(message = 'Traitement en cours...') {
        // Disable compress button and show loading
        this.compressBtn.disabled = true;
        const btnText = this.compressBtn.querySelector('span');
        const loading = this.compressBtn.querySelector('.loading');
        
        if (btnText) btnText.style.display = 'none';
        if (loading) {
            loading.style.display = 'flex';
            const span = loading.querySelector('span');
            if (span && message) span.textContent = message;
        }
    }
    
    hideLoading() {
        // Re-enable compress button and hide loading
        this.compressBtn.disabled = !this.pdfDoc;
        const btnText = this.compressBtn.querySelector('span');
        const loading = this.compressBtn.querySelector('.loading');
        
        if (btnText) btnText.style.display = 'block';
        if (loading) loading.style.display = 'none';
    }
    
    formatFileSize(bytes) {
        if (bytes === 0) return '0 Byte';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }
}

// Initialiser l'application
document.addEventListener('DOMContentLoaded', () => {
    window.pdfCompressor = new PDFCompressor();
});