class PDFToImageConverter {
    constructor() {
        this.pdfDoc = null;
        this.currentPage = 1;
        this.totalPages = 0;
        this.convertedImages = [];
        this.selectedImages = new Set();
        this.format = 'jpg';
        this.quality = 0.85;
        this.dpi = 150;
        this.pageMode = 'all';
        this.pageRange = { from: 1, to: 1 };
        this.singlePage = 1;
        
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
        this.fileSize = document.getElementById('fileSize');
        this.pages = document.getElementById('pages');
        this.statusText = document.getElementById('statusText');
        
        // Format options
        this.formatOptions = document.querySelectorAll('.format-option');
        
        // Quality slider
        this.qualitySlider = document.getElementById('qualitySlider');
        this.qualityValue = document.getElementById('qualityValue');
        this.qualityDescription = document.getElementById('qualityDescription');
        
        // Resolution options
        this.resolutionOptions = document.querySelectorAll('.resolution-option');
        
        // Page options
        this.pageOptions = document.querySelectorAll('.page-option');
        this.pageRangeInput = document.getElementById('pageRangeInput');
        this.singlePageInput = document.getElementById('singlePageInput');
        this.pageFrom = document.getElementById('pageFrom');
        this.pageTo = document.getElementById('pageTo');
        this.pageNumber = document.getElementById('pageNumber');
        this.rangeHint = document.getElementById('rangeHint');
        
        // Additional options
        this.addPageNumbers = document.getElementById('addPageNumbers');
        this.addWatermark = document.getElementById('addWatermark');
        this.compressImages = document.getElementById('compressImages');
        
        // Convert button
        this.convertBtn = document.getElementById('convertBtn');
        
        // Preview elements
        this.prevPage = document.getElementById('prevPage');
        this.nextPage = document.getElementById('nextPage');
        this.pageIndicator = document.getElementById('pageIndicator');
        this.previewImage = document.getElementById('previewImage');
        this.imageFormat = document.getElementById('imageFormat');
        this.imageSize = document.getElementById('imageSize');
        this.imageDimensions = document.getElementById('imageDimensions');
        this.downloadPreview = document.getElementById('downloadPreview');
        
        // Results elements
        this.conversionResults = document.getElementById('conversionResults');
        this.convertedCount = document.getElementById('convertedCount');
        this.resultsGrid = document.getElementById('resultsGrid');
        this.downloadAll = document.getElementById('downloadAll');
        this.downloadSelected = document.getElementById('downloadSelected');
        this.selectAll = document.getElementById('selectAll');
        this.clearSelection = document.getElementById('clearSelection');
    }
    
    bindEvents() {
        // File selection
        this.pdfInput.addEventListener('change', (e) => this.loadPDF(e));
        this.changeFile.addEventListener('click', () => this.resetFile());
        
        // Format selection
        this.formatOptions.forEach(option => {
            option.addEventListener('click', (e) => this.selectFormat(e.currentTarget));
        });
        
        // Quality slider
        this.qualitySlider.addEventListener('input', () => this.updateQuality());
        
        // Resolution selection
        this.resolutionOptions.forEach(option => {
            option.addEventListener('click', (e) => this.selectResolution(e.currentTarget));
        });
        
        // Page mode selection
        this.pageOptions.forEach(option => {
            option.addEventListener('click', (e) => this.selectPageMode(e.currentTarget));
        });
        
        // Page range inputs
        this.pageFrom.addEventListener('input', () => this.updatePageRange());
        this.pageTo.addEventListener('input', () => this.updatePageRange());
        this.pageNumber.addEventListener('input', () => this.updateSinglePage());
        
        // Convert button
        this.convertBtn.addEventListener('click', () => this.convertToImages());
        
        // Preview navigation
        this.prevPage.addEventListener('click', () => this.navigatePage(-1));
        this.nextPage.addEventListener('click', () => this.navigatePage(1));
        this.downloadPreview.addEventListener('click', () => this.downloadCurrentPreview());
        
        // Results actions
        this.downloadAll.addEventListener('click', () => this.downloadAllImages());
        this.downloadSelected.addEventListener('click', () => this.downloadSelectedImages());
        this.selectAll.addEventListener('click', () => this.toggleSelectAll());
        this.clearSelection.addEventListener('click', () => this.clearImageSelection());
        
        // Update convert button state
        this.pdfInput.addEventListener('change', () => this.updateConvertButton());
    }
    
    setupDragAndDrop() {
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
        
        if (file.size > 30 * 1024 * 1024) { // 30 MB limit
            alert('Le fichier est trop volumineux. Taille maximale: 30 Mo.');
            return;
        }
        
        await this.handlePDFFile(file);
    }
    
    async handlePDFFile(file) {
        this.showLoading('Chargement du PDF...');
        
        try {
            // Store file info
            this.originalFile = file;
            
            // Load PDF
            const arrayBuffer = await file.arrayBuffer();
            const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
            this.pdfDoc = await loadingTask.promise;
            this.totalPages = this.pdfDoc.numPages;
            
            // Update UI
            this.updateFileInfo(file);
            this.updatePageRangeInputs();
            this.updateConvertButton();
            
            // Show file info
            this.uploadContent.style.display = 'none';
            this.fileInfo.style.display = 'block';
            
            // Render first page preview
            await this.renderPagePreview(1);
            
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
        this.fileSize.textContent = this.formatFileSize(file.size);
        this.pages.textContent = this.totalPages;
        this.statusText.textContent = 'Prêt à convertir';
    }
    
    updatePageRangeInputs() {
        // Set max values
        this.pageFrom.max = this.totalPages;
        this.pageTo.max = this.totalPages;
        this.pageNumber.max = this.totalPages;
        
        // Set initial values
        this.pageFrom.value = 1;
        this.pageTo.value = this.totalPages;
        this.pageNumber.value = 1;
        
        this.pageRange = { from: 1, to: this.totalPages };
        this.singlePage = 1;
        
        this.updateRangeHint();
    }
    
    updateRangeHint() {
        const from = parseInt(this.pageFrom.value);
        const to = parseInt(this.pageTo.value);
        const total = Math.max(0, to - from + 1);
        this.rangeHint.textContent = `${total} page${total !== 1 ? 's' : ''} seront converties`;
    }
    
    selectFormat(element) {
        // Remove active class from all formats
        this.formatOptions.forEach(opt => opt.classList.remove('active'));
        
        // Add active class to selected format
        element.classList.add('active');
        
        // Get format
        this.format = element.getAttribute('data-format');
        
        // Update preview
        this.imageFormat.textContent = `Format: ${this.format.toUpperCase()}`;
        
        // Update quality description for PNG
        if (this.format === 'png') {
            this.qualityDescription.textContent = 'PNG utilise une compression sans perte';
        } else if (this.format === 'webp') {
            this.qualityDescription.textContent = 'WebP offre un excellent compromis';
        } else {
            this.qualityDescription.textContent = 'Bon compromis qualité/taille';
        }
    }
    
    updateQuality() {
        const value = this.qualitySlider.value;
        this.quality = value / 100;
        this.qualityValue.textContent = `${value}%`;
        
        // Update description based on quality
        if (value >= 90) {
            this.qualityDescription.textContent = 'Qualité maximale, taille élevée';
        } else if (value >= 70) {
            this.qualityDescription.textContent = 'Bon compromis qualité/taille';
        } else if (value >= 50) {
            this.qualityDescription.textContent = 'Taille réduite, qualité acceptable';
        } else {
            this.qualityDescription.textContent = 'Taille minimale, qualité basse';
        }
    }
    
    selectResolution(element) {
        // Remove active class from all resolutions
        this.resolutionOptions.forEach(opt => opt.classList.remove('active'));
        
        // Add active class to selected resolution
        element.classList.add('active');
        
        // Get DPI
        this.dpi = parseInt(element.getAttribute('data-dpi'));
    }
    
    selectPageMode(element) {
        // Remove active class from all modes
        this.pageOptions.forEach(opt => opt.classList.remove('active'));
        
        // Add active class to selected mode
        element.classList.add('active');
        
        // Get page mode
        this.pageMode = element.getAttribute('data-pages');
        
        // Show/hide input fields
        if (this.pageMode === 'range') {
            this.pageRangeInput.style.display = 'block';
            this.singlePageInput.style.display = 'none';
        } else if (this.pageMode === 'single') {
            this.pageRangeInput.style.display = 'none';
            this.singlePageInput.style.display = 'block';
        } else {
            this.pageRangeInput.style.display = 'none';
            this.singlePageInput.style.display = 'none';
        }
    }
    
    updatePageRange() {
        const from = parseInt(this.pageFrom.value);
        const to = parseInt(this.pageTo.value);
        
        // Validate range
        if (from < 1) this.pageFrom.value = 1;
        if (to > this.totalPages) this.pageTo.value = this.totalPages;
        if (from > to) this.pageFrom.value = to;
        
        this.pageRange = {
            from: parseInt(this.pageFrom.value),
            to: parseInt(this.pageTo.value)
        };
        
        this.updateRangeHint();
    }
    
    updateSinglePage() {
        let page = parseInt(this.pageNumber.value);
        
        // Validate page number
        if (page < 1) page = 1;
        if (page > this.totalPages) page = this.totalPages;
        
        this.pageNumber.value = page;
        this.singlePage = page;
    }
    
    updateConvertButton() {
        this.convertBtn.disabled = !this.pdfDoc;
    }
    
    async renderPagePreview(pageNum) {
        if (!this.pdfDoc || pageNum < 1 || pageNum > this.totalPages) return;
        
        this.currentPage = pageNum;
        
        try {
            const page = await this.pdfDoc.getPage(pageNum);
            
            // Calculate scale based on DPI
            const scale = this.dpi / 72; // 72 is standard PDF DPI
            const viewport = page.getViewport({ scale });
            
            // Create canvas
            const canvas = document.createElement('canvas');
            const context = canvas.getContext('2d');
            
            canvas.width = viewport.width;
            canvas.height = viewport.height;
            
            // Render page to canvas
            await page.render({
                canvasContext: context,
                viewport: viewport
            }).promise;
            
            // Convert to image
            const mimeType = this.getMimeType();
            const imageData = canvas.toDataURL(mimeType, this.quality);
            
            // Update preview
            this.previewImage.src = imageData;
            this.updatePreviewInfo(canvas, imageData);
            this.updateNavigation();
            
            // Store for later use
            this.currentPreview = {
                imageData: imageData,
                page: pageNum,
                canvas: canvas
            };
            
        } catch (error) {
            console.error('Erreur lors du rendu de la page:', error);
        }
    }
    
    updatePreviewInfo(canvas, imageData) {
        // Update page indicator
        this.pageIndicator.textContent = `Page ${this.currentPage}/${this.totalPages}`;
        
        // Update image info
        this.imageFormat.textContent = `Format: ${this.format.toUpperCase()}`;
        this.imageDimensions.textContent = `Dimensions: ${canvas.width}×${canvas.height}px`;
        
        // Calculate image size
        const size = this.calculateImageSize(imageData);
        this.imageSize.textContent = `Taille: ${size}`;
    }
    
    updateNavigation() {
        this.prevPage.disabled = this.currentPage <= 1;
        this.nextPage.disabled = this.currentPage >= this.totalPages;
    }
    
    navigatePage(delta) {
        const newPage = this.currentPage + delta;
        if (newPage >= 1 && newPage <= this.totalPages) {
            this.renderPagePreview(newPage);
        }
    }
    
    async convertToImages() {
        if (!this.pdfDoc) return;
        
        this.showLoading('Conversion en cours...');
        this.convertedImages = [];
        this.selectedImages.clear();
        
        try {
            // Determine which pages to convert
            let pagesToConvert = [];
            
            if (this.pageMode === 'all') {
                for (let i = 1; i <= this.totalPages; i++) {
                    pagesToConvert.push(i);
                }
            } else if (this.pageMode === 'range') {
                const { from, to } = this.pageRange;
                for (let i = from; i <= to; i++) {
                    pagesToConvert.push(i);
                }
            } else if (this.pageMode === 'single') {
                pagesToConvert.push(this.singlePage);
            }
            
            // Convert each page
            for (let i = 0; i < pagesToConvert.length; i++) {
                const pageNum = pagesToConvert[i];
                await this.convertPage(pageNum, i + 1);
                
                // Update progress
                this.updateProgress(i + 1, pagesToConvert.length);
            }
            
            // Show results
            this.showResults();
            this.updateStatus(`Converti ${pagesToConvert.length} page${pagesToConvert.length !== 1 ? 's' : ''}`);
            
        } catch (error) {
            console.error('Erreur lors de la conversion:', error);
            alert('Une erreur est survenue lors de la conversion.');
        } finally {
            this.hideLoading();
        }
    }
    
    async convertPage(pageNum, index) {
        const page = await this.pdfDoc.getPage(pageNum);
        
        // Calculate scale based on DPI
        const scale = this.dpi / 72;
        const viewport = page.getViewport({ scale });
        
        // Create canvas
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        
        // Render page to canvas
        await page.render({
            canvasContext: context,
            viewport: viewport
        }).promise;
        
        // Add page number if enabled
        if (this.addPageNumbers.checked) {
            this.addPageNumberToCanvas(context, canvas, pageNum);
        }
        
        // Add watermark if enabled
        if (this.addWatermark.checked) {
            this.addWatermarkToCanvas(context, canvas);
        }
        
        // Convert to image
        const mimeType = this.getMimeType();
        const imageData = canvas.toDataURL(mimeType, this.quality);
        
        // Store converted image
        this.convertedImages.push({
            page: pageNum,
            index: index,
            imageData: imageData,
            canvas: canvas,
            format: this.format,
            size: this.calculateImageSize(imageData),
            dimensions: `${canvas.width}×${canvas.height}px`
        });
        
        // Add thumbnail to results grid
        this.addResultThumbnail(this.convertedImages[this.convertedImages.length - 1]);
    }
    
    addPageNumberToCanvas(context, canvas, pageNum) {
        context.save();
        context.font = 'bold 24px Arial';
        context.fillStyle = 'rgba(0, 0, 0, 0.5)';
        context.textAlign = 'center';
        context.textBaseline = 'bottom';
        context.fillText(`Page ${pageNum}`, canvas.width / 2, canvas.height - 20);
        context.restore();
    }
    
    addWatermarkToCanvas(context, canvas) {
        context.save();
        context.font = 'bold 48px Arial';
        context.fillStyle = 'rgba(0, 0, 0, 0.1)';
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.rotate(-Math.PI / 6);
        context.fillText('NexusPDF', canvas.width / 2, canvas.height / 2);
        context.restore();
    }
    
    addResultThumbnail(image) {
        const thumbnail = document.createElement('div');
        thumbnail.className = 'result-item';
        thumbnail.dataset.index = image.index - 1;
        
        // Create thumbnail image
        const img = document.createElement('img');
        img.className = 'result-thumbnail';
        img.src = image.imageData;
        img.alt = `Page ${image.page}`;
        
        // Create info overlay
        const info = document.createElement('div');
        info.className = 'result-info';
        info.textContent = `Page ${image.page}`;
        
        // Create checkbox
        const checkbox = document.createElement('div');
        checkbox.className = 'result-checkbox';
        const icon = document.createElement('i');
        icon.className = 'fas fa-check';
        checkbox.appendChild(icon);
        
        thumbnail.appendChild(img);
        thumbnail.appendChild(info);
        thumbnail.appendChild(checkbox);
        
        // Add click event
        thumbnail.addEventListener('click', (e) => {
            if (e.target === checkbox || e.target === icon) return;
            this.toggleImageSelection(image.index - 1);
        });
        
        this.resultsGrid.appendChild(thumbnail);
    }
    
    toggleImageSelection(index) {
        if (this.selectedImages.has(index)) {
            this.selectedImages.delete(index);
        } else {
            this.selectedImages.add(index);
        }
        
        // Update UI
        const items = this.resultsGrid.querySelectorAll('.result-item');
        items.forEach((item, i) => {
            if (this.selectedImages.has(i)) {
                item.classList.add('selected');
            } else {
                item.classList.remove('selected');
            }
        });
        
        // Update select all checkbox
        this.updateSelectAllCheckbox();
    }
    
    updateSelectAllCheckbox() {
        const allSelected = this.selectedImages.size === this.convertedImages.length;
        this.selectAll.checked = allSelected;
    }
    
    toggleSelectAll() {
        const allSelected = this.selectedImages.size === this.convertedImages.length;
        
        if (allSelected) {
            this.selectedImages.clear();
        } else {
            this.convertedImages.forEach((_, index) => {
                this.selectedImages.add(index);
            });
        }
        
        // Update UI
        const items = this.resultsGrid.querySelectorAll('.result-item');
        items.forEach((item, i) => {
            item.classList.toggle('selected', !allSelected);
        });
    }
    
    clearImageSelection() {
        this.selectedImages.clear();
        
        // Update UI
        const items = this.resultsGrid.querySelectorAll('.result-item');
        items.forEach(item => item.classList.remove('selected'));
        
        this.selectAll.checked = false;
    }
    
    updateProgress(current, total) {
        const percent = Math.round((current / total) * 100);
        const loadingText = document.querySelector('.loading span');
        if (loadingText) {
            loadingText.textContent = `Conversion en cours... ${percent}%`;
        }
    }
    
    showResults() {
        // Update count
        this.convertedCount.textContent = `${this.convertedImages.length} image${this.convertedImages.length !== 1 ? 's' : ''} générée${this.convertedImages.length !== 1 ? 's' : ''}`;
        
        // Show results section
        this.conversionResults.style.display = 'block';
        
        // Scroll to results
        this.conversionResults.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    
    hideResults() {
        this.conversionResults.style.display = 'none';
        this.resultsGrid.innerHTML = '';
        this.convertedImages = [];
        this.selectedImages.clear();
    }
    
    updateStatus(message) {
        this.statusText.textContent = message;
    }
    
    downloadCurrentPreview() {
        if (!this.currentPreview) return;
        
        const image = this.currentPreview;
        this.downloadImage(image.imageData, `page-${image.page}.${this.format}`);
    }
    
    async downloadAllImages() {
        if (this.convertedImages.length === 0) return;
        
        this.showLoading('Création de l\'archive ZIP...');
        
        try {
            const zip = new JSZip();
            
            // Add all images to zip
            this.convertedImages.forEach((image, index) => {
                // Convert data URL to blob
                const blob = this.dataURLtoBlob(image.imageData);
                const filename = `page-${image.page}.${this.format}`;
                zip.file(filename, blob);
            });
            
            // Generate zip file
            const content = await zip.generateAsync({ type: 'blob' });
            
            // Download zip
            const zipName = `${this.originalFile.name.replace('.pdf', '')}_images.zip`;
            saveAs(content, zipName);
            
            this.showSuccessMessage('Archive ZIP téléchargée !');
            
        } catch (error) {
            console.error('Erreur lors de la création du ZIP:', error);
            alert('Erreur lors de la création de l\'archive ZIP.');
        } finally {
            this.hideLoading();
        }
    }
    
    async downloadSelectedImages() {
        if (this.selectedImages.size === 0) {
            alert('Veuillez sélectionner au moins une image à télécharger.');
            return;
        }
        
        if (this.selectedImages.size === 1) {
            // Download single image
            const index = Array.from(this.selectedImages)[0];
            const image = this.convertedImages[index];
            this.downloadImage(image.imageData, `page-${image.page}.${this.format}`);
        } else {
            // Download multiple images as zip
            this.showLoading('Création de l\'archive ZIP...');
            
            try {
                const zip = new JSZip();
                
                // Add selected images to zip
                this.selectedImages.forEach(index => {
                    const image = this.convertedImages[index];
                    const blob = this.dataURLtoBlob(image.imageData);
                    const filename = `page-${image.page}.${this.format}`;
                    zip.file(filename, blob);
                });
                
                // Generate zip file
                const content = await zip.generateAsync({ type: 'blob' });
                
                // Download zip
                const zipName = `${this.originalFile.name.replace('.pdf', '')}_selection.zip`;
                saveAs(content, zipName);
                
                this.showSuccessMessage('Archive ZIP téléchargée !');
                
            } catch (error) {
                console.error('Erreur lors de la création du ZIP:', error);
                alert('Erreur lors de la création de l\'archive ZIP.');
            } finally {
                this.hideLoading();
            }
        }
    }
    
    downloadImage(dataUrl, filename) {
        const link = document.createElement('a');
        link.href = dataUrl;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        this.showSuccessMessage('Image téléchargée !');
    }
    
    dataURLtoBlob(dataUrl) {
        const arr = dataUrl.split(',');
        const mime = arr[0].match(/:(.*?);/)[1];
        const bstr = atob(arr[1]);
        let n = bstr.length;
        const u8arr = new Uint8Array(n);
        
        while (n--) {
            u8arr[n] = bstr.charCodeAt(n);
        }
        
        return new Blob([u8arr], { type: mime });
    }
    
    getMimeType() {
        switch (this.format) {
            case 'jpg': return 'image/jpeg';
            case 'png': return 'image/png';
            case 'webp': return 'image/webp';
            default: return 'image/jpeg';
        }
    }
    
    calculateImageSize(dataUrl) {
        // Approximate size from base64 string
        const size = (dataUrl.length * 3) / 4;
        return this.formatFileSize(size);
    }
    
    resetFile() {
        this.pdfDoc = null;
        this.currentPage = 1;
        this.totalPages = 0;
        this.convertedImages = [];
        this.selectedImages.clear();
        
        // Reset UI
        this.uploadContent.style.display = 'block';
        this.fileInfo.style.display = 'none';
        this.convertBtn.disabled = true;
        this.pdfInput.value = '';
        
        // Hide preview
        const emptyPreview = document.querySelector('.empty-preview');
        const imagePreview = document.getElementById('imagePreview');
        if (emptyPreview) emptyPreview.style.display = 'block';
        if (imagePreview) imagePreview.style.display = 'none';
        
        // Hide results
        this.hideResults();
        
        // Reset status
        this.updateStatus('Prêt à convertir');
    }
    
    showLoading(message = 'Traitement en cours...') {
        this.convertBtn.disabled = true;
        const btnText = this.convertBtn.querySelector('span');
        const loading = this.convertBtn.querySelector('.loading');
        
        if (btnText) btnText.style.display = 'none';
        if (loading) {
            loading.style.display = 'flex';
            const span = loading.querySelector('span');
            if (span && message) span.textContent = message;
        }
    }
    
    hideLoading() {
        this.convertBtn.disabled = !this.pdfDoc;
        const btnText = this.convertBtn.querySelector('span');
        const loading = this.convertBtn.querySelector('.loading');
        
        if (btnText) btnText.style.display = 'block';
        if (loading) loading.style.display = 'none';
    }
    
    showSuccessMessage(message) {
        const notification = document.createElement('div');
        notification.className = 'success-notification';
        notification.innerHTML = `
            <i class="fas fa-check-circle"></i>
            <div>
                <strong>Succès !</strong>
                <p>${message}</p>
            </div>
        `;
        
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

// Initialiser l'application
document.addEventListener('DOMContentLoaded', () => {
    window.pdfToImageConverter = new PDFToImageConverter();
});