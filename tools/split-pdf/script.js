class PDFSplitter {
    constructor() {
        this.pdfDoc = null;
        this.totalPages = 0;
        this.pageThumbnails = [];
        this.selectedPages = new Set();
        this.splitMode = 'single';
        this.ranges = [];
        this.generatedFiles = [];
        
        this.initialize();
    }
    
    initialize() {
        this.initializeElements();
        this.bindEvents();
        this.setupDragAndDrop();
        this.addDefaultRange();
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
        
        // Pages visualization
        this.pagesVisualization = document.getElementById('pagesVisualization');
        this.pagesContainer = document.getElementById('pagesContainer');
        this.pagesIndicator = document.getElementById('pagesIndicator');
        this.prevPages = document.getElementById('prevPages');
        this.nextPages = document.getElementById('nextPages');
        this.viewAll = document.getElementById('viewAll');
        
        // Split modes
        this.modeOptions = document.querySelectorAll('.mode-option');
        this.singleOptions = document.getElementById('singleOptions');
        this.rangeOptions = document.getElementById('rangeOptions');
        this.customOptions = document.getElementById('customOptions');
        
        // Single mode options
        this.zipSingle = document.getElementById('zipSingle');
        this.preserveQuality = document.getElementById('preserveQuality');
        this.namingOriginal = document.getElementById('namingOriginal');
        this.namingCustom = document.getElementById('namingCustom');
        this.customNaming = document.getElementById('customNaming');
        this.filePrefix = document.getElementById('filePrefix');
        this.namingPreview = document.getElementById('namingPreview');
        
        // Range mode options
        this.rangesList = document.getElementById('rangesList');
        this.addRange = document.getElementById('addRange');
        this.rangeHint = document.getElementById('rangeHint');
        
        // Custom mode options
        this.selectedSummary = document.getElementById('selectedSummary');
        this.selectAllPages = document.getElementById('selectAllPages');
        this.clearSelection = document.getElementById('clearSelection');
        
        // All pages summary
        this.totalPagesElement = document.getElementById('totalPages');
        this.selectedCount = document.getElementById('selectedCount');
        this.totalCount = document.getElementById('totalCount');
        
        // Split button
        this.splitBtn = document.getElementById('splitBtn');
        
        // Results panel
        this.resultsPanel = document.getElementById('resultsPanel');
        this.resultsMessage = document.getElementById('resultsMessage');
        this.resultsList = document.getElementById('resultsList');
        this.downloadAll = document.getElementById('downloadAll');
        this.downloadIndividual = document.getElementById('downloadIndividual');
    }
    
    bindEvents() {
        // File selection
        this.pdfInput.addEventListener('change', (e) => this.loadPDF(e));
        this.changeFile.addEventListener('click', () => this.resetFile());
        
        // Pages navigation
        this.prevPages.addEventListener('click', () => this.navigatePages(-1));
        this.nextPages.addEventListener('click', () => this.navigatePages(1));
        this.viewAll.addEventListener('click', () => this.showAllPages());
        
        // Split mode selection
        this.modeOptions.forEach(option => {
            option.addEventListener('click', (e) => this.selectSplitMode(e.currentTarget));
        });
        
        // Naming options
        this.namingOriginal.addEventListener('change', () => this.updateNamingOptions());
        this.namingCustom.addEventListener('change', () => this.updateNamingOptions());
        this.filePrefix.addEventListener('input', () => this.updateNamingPreview());
        
        // Range management
        this.addRange.addEventListener('click', () => this.addNewRange());
        
        // Custom selection
        this.selectAllPages.addEventListener('click', () => this.selectAll());
        this.clearSelection.addEventListener('click', () => this.clearAll());
        
        // Split button
        this.splitBtn.addEventListener('click', () => this.splitPDF());
        
        // Results actions
        this.downloadAll.addEventListener('click', () => this.downloadAllFiles());
        this.downloadIndividual.addEventListener('click', () => this.downloadIndividualFiles());
        
        // Update split button state
        this.pdfInput.addEventListener('change', () => this.updateSplitButton());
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
        
        if (file.size > 30 * 1024 * 1024) {
            alert('Le fichier est trop volumineux. Taille maximale: 30 Mo.');
            return;
        }
        
        await this.handlePDFFile(file);
    }
    
    async handlePDFFile(file) {
        this.showLoading('Chargement du PDF...');
        
        try {
            this.originalFile = file;
            const arrayBuffer = await file.arrayBuffer();
            const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
            this.pdfDoc = await loadingTask.promise;
            this.totalPages = this.pdfDoc.numPages;
            
            this.updateFileInfo(file);
            this.updatePagesSummary();
            this.updateSplitButton();
            this.updateRangeLimits();
            
            this.uploadContent.style.display = 'none';
            this.fileInfo.style.display = 'block';
            this.pagesVisualization.style.display = 'flex';
            
            await this.generatePageThumbnails();
            this.renderPages(0, 12);
            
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
        this.statusText.textContent = 'Prêt à fractionner';
    }
    
    updatePagesSummary() {
        this.totalPagesElement.textContent = this.totalPages;
        this.totalCount.textContent = this.totalPages;
        this.updateSelectionCount();
    }
    
    updateSelectionCount() {
        const count = this.selectedPages.size;
        this.selectedCount.textContent = count;
        this.selectedSummary.innerHTML = `<i class="fas fa-check-circle"></i>
            <span>${count} page${count !== 1 ? 's' : ''} sélectionnée${count !== 1 ? 's' : ''}</span>`;
    }
    
    async generatePageThumbnails() {
        this.pageThumbnails = [];
        const batchSize = 4;
        
        for (let i = 1; i <= this.totalPages; i += batchSize) {
            const batchEnd = Math.min(i + batchSize - 1, this.totalPages);
            
            for (let j = i; j <= batchEnd; j++) {
                await this.generateThumbnail(j);
                this.updateProgress(j, this.totalPages);
            }
        }
    }
    
    async generateThumbnail(pageNum) {
        const page = await this.pdfDoc.getPage(pageNum);
        const viewport = page.getViewport({ scale: 0.2 }); // Small scale for thumbnails
        
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        
        await page.render({
            canvasContext: context,
            viewport: viewport
        }).promise;
        
        this.pageThumbnails.push({
            page: pageNum,
            thumbnail: canvas.toDataURL('image/jpeg', 0.7),
            canvas: canvas
        });
    }
    
    renderPages(startIndex, count) {
        this.pagesContainer.innerHTML = '';
        const endIndex = Math.min(startIndex + count, this.pageThumbnails.length);
        
        for (let i = startIndex; i < endIndex; i++) {
            const thumbnail = this.pageThumbnails[i];
            this.pagesContainer.appendChild(this.createPageThumbnail(thumbnail, i));
        }
        
        this.updatePagesIndicator(startIndex, endIndex);
    }
    
    createPageThumbnail(thumbnail, index) {
        const div = document.createElement('div');
        div.className = `page-thumbnail ${this.selectedPages.has(thumbnail.page) ? 'selected' : ''}`;
        div.dataset.page = thumbnail.page;
        div.dataset.index = index;
        
        const img = document.createElement('img');
        img.src = thumbnail.thumbnail;
        img.alt = `Page ${thumbnail.page}`;
        
        const number = document.createElement('div');
        number.className = 'page-number';
        number.textContent = thumbnail.page;
        
        const checkbox = document.createElement('div');
        checkbox.className = 'page-checkbox';
        const icon = document.createElement('i');
        icon.className = 'fas fa-check';
        checkbox.appendChild(icon);
        
        div.appendChild(img);
        div.appendChild(number);
        div.appendChild(checkbox);
        
        div.addEventListener('click', (e) => {
            if (e.target === checkbox || e.target === icon) return;
            this.togglePageSelection(thumbnail.page);
            div.classList.toggle('selected');
        });
        
        return div;
    }
    
    togglePageSelection(pageNum) {
        if (this.selectedPages.has(pageNum)) {
            this.selectedPages.delete(pageNum);
        } else {
            this.selectedPages.add(pageNum);
        }
        this.updateSelectionCount();
    }
    
    selectAll() {
        for (let i = 1; i <= this.totalPages; i++) {
            this.selectedPages.add(i);
        }
        this.updateThumbnailsSelection();
        this.updateSelectionCount();
    }
    
    clearAll() {
        this.selectedPages.clear();
        this.updateThumbnailsSelection();
        this.updateSelectionCount();
    }
    
    updateThumbnailsSelection() {
        const thumbnails = this.pagesContainer.querySelectorAll('.page-thumbnail');
        thumbnails.forEach(thumb => {
            const pageNum = parseInt(thumb.dataset.page);
            thumb.classList.toggle('selected', this.selectedPages.has(pageNum));
        });
    }
    
    updatePagesIndicator(start, end) {
        this.pagesIndicator.textContent = `Pages ${start + 1}-${end}`;
        this.prevPages.disabled = start === 0;
        this.nextPages.disabled = end >= this.pageThumbnails.length;
    }
    
    navigatePages(direction) {
        const currentStart = parseInt(this.pagesIndicator.textContent.split(' ')[1].split('-')[0]) - 1;
        const newStart = currentStart + (direction * 12);
        
        if (newStart >= 0 && newStart < this.pageThumbnails.length) {
            this.renderPages(newStart, 12);
        }
    }
    
    showAllPages() {
        this.pagesContainer.innerHTML = '';
        
        this.pageThumbnails.forEach((thumbnail, index) => {
            this.pagesContainer.appendChild(this.createPageThumbnail(thumbnail, index));
        });
        
        this.pagesIndicator.textContent = `Toutes les pages (${this.totalPages})`;
        this.prevPages.disabled = true;
        this.nextPages.disabled = true;
    }
    
    selectSplitMode(element) {
        this.modeOptions.forEach(opt => opt.classList.remove('active'));
        element.classList.add('active');
        
        this.splitMode = element.getAttribute('data-mode');
        
        // Show/hide mode options
        this.singleOptions.style.display = this.splitMode === 'single' ? 'block' : 'none';
        this.rangeOptions.style.display = this.splitMode === 'range' ? 'block' : 'none';
        this.customOptions.style.display = this.splitMode === 'custom' ? 'block' : 'none';
    }
    
    addDefaultRange() {
        this.ranges = [{ from: 1, to: 1 }];
        this.updateRangesList();
    }
    
    addNewRange() {
        const lastRange = this.ranges[this.ranges.length - 1];
        const newFrom = lastRange ? lastRange.to + 1 : 1;
        
        this.ranges.push({
            from: newFrom,
            to: newFrom
        });
        
        this.updateRangesList();
        this.updateRangeHint();
    }
    
    updateRangesList() {
        this.rangesList.innerHTML = '';
        
        this.ranges.forEach((range, index) => {
            const rangeItem = document.createElement('div');
            rangeItem.className = 'range-item';
            
            rangeItem.innerHTML = `
                <div class="range-inputs">
                    <input type="number" class="range-from" value="${range.from}" min="1" 
                           max="${this.totalPages || 999}" data-index="${index}">
                    <span class="range-label">à</span>
                    <input type="number" class="range-to" value="${range.to}" min="1" 
                           max="${this.totalPages || 999}" data-index="${index}">
                </div>
                <div class="range-actions">
                    <button class="range-action delete-range" data-index="${index}" title="Supprimer">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            `;
            
            this.rangesList.appendChild(rangeItem);
        });
        
        // Add event listeners
        this.rangesList.querySelectorAll('.range-from, .range-to').forEach(input => {
            input.addEventListener('input', (e) => this.updateRangeValue(e));
        });
        
        this.rangesList.querySelectorAll('.delete-range').forEach(button => {
            button.addEventListener('click', (e) => this.deleteRange(e));
        });
    }
    
    updateRangeValue(event) {
        const index = parseInt(event.target.dataset.index);
        const value = parseInt(event.target.value);
        
        if (event.target.classList.contains('range-from')) {
            this.ranges[index].from = Math.max(1, Math.min(value, this.totalPages || 999));
            if (this.ranges[index].from > this.ranges[index].to) {
                this.ranges[index].to = this.ranges[index].from;
            }
        } else {
            this.ranges[index].to = Math.max(1, Math.min(value, this.totalPages || 999));
            if (this.ranges[index].to < this.ranges[index].from) {
                this.ranges[index].from = this.ranges[index].to;
            }
        }
        
        this.updateRangesList();
        this.updateRangeHint();
    }
    
    deleteRange(event) {
        const index = parseInt(event.currentTarget.dataset.index);
        this.ranges.splice(index, 1);
        
        if (this.ranges.length === 0) {
            this.addNewRange();
        }
        
        this.updateRangesList();
        this.updateRangeHint();
    }
    
    updateRangeLimits() {
        this.ranges.forEach(range => {
            range.to = Math.min(range.to, this.totalPages);
        });
        this.updateRangesList();
        this.updateRangeHint();
    }
    
    updateRangeHint() {
        const totalPagesInRanges = this.ranges.reduce((total, range) => {
            return total + (range.to - range.from + 1);
        }, 0);
        
        this.rangeHint.textContent = `${totalPagesInRanges} page${totalPagesInRanges !== 1 ? 's' : ''} dans ${this.ranges.length} plage${this.ranges.length !== 1 ? 's' : ''}`;
    }
    
    updateNamingOptions() {
        this.customNaming.style.display = this.namingCustom.checked ? 'flex' : 'none';
        this.updateNamingPreview();
    }
    
    updateNamingPreview() {
        const prefix = this.filePrefix.value.trim() || 'Document';
        this.namingPreview.textContent = `${prefix}_page_1.pdf`;
    }
    
    updateSplitButton() {
        this.splitBtn.disabled = !this.pdfDoc;
    }
    
    async splitPDF() {
        if (!this.pdfDoc) return;
        
        this.showLoading('Fractionnement en cours...');
        this.generatedFiles = [];
        
        try {
            let pagesToSplit = [];
            
            // Determine which pages to split based on mode
            switch (this.splitMode) {
                case 'single':
                    // Split each page individually
                    for (let i = 1; i <= this.totalPages; i++) {
                        pagesToSplit.push([i]);
                    }
                    break;
                    
                case 'range':
                    // Split by defined ranges
                    pagesToSplit = this.ranges.map(range => {
                        const pages = [];
                        for (let i = range.from; i <= range.to; i++) {
                            pages.push(i);
                        }
                        return pages;
                    }).filter(pages => pages.length > 0);
                    break;
                    
                case 'custom':
                    // Split selected pages
                    const sortedPages = Array.from(this.selectedPages).sort((a, b) => a - b);
                    if (sortedPages.length === 0) {
                        alert('Veuillez sélectionner au moins une page.');
                        return;
                    }
                    pagesToSplit = sortedPages.map(page => [page]);
                    break;
            }
            
            // Split each group of pages
            for (let i = 0; i < pagesToSplit.length; i++) {
                await this.splitPageGroup(pagesToSplit[i], i + 1);
                this.updateProgress(i + 1, pagesToSplit.length);
            }
            
            // Show results
            this.showResults();
            this.updateStatus(`Fractionné en ${pagesToSplit.length} fichier${pagesToSplit.length !== 1 ? 's' : ''}`);
            
        } catch (error) {
            console.error('Erreur lors du fractionnement:', error);
            alert('Une erreur est survenue lors du fractionnement du PDF.');
        } finally {
            this.hideLoading();
        }
    }
    
    async splitPageGroup(pages, index) {
        const { jsPDF } = window.jspdf;
        const pdf = new jsPDF();
        
        for (let i = 0; i < pages.length; i++) {
            const pageNum = pages[i];
            const page = await this.pdfDoc.getPage(pageNum);
            const viewport = page.getViewport({ scale: 1.0 });
            
            // Create canvas for page rendering
            const canvas = document.createElement('canvas');
            const context = canvas.getContext('2d');
            canvas.width = viewport.width;
            canvas.height = viewport.height;
            
            // Render page to canvas
            await page.render({
                canvasContext: context,
                viewport: viewport
            }).promise;
            
            // Add page to new PDF
            const imageData = canvas.toDataURL('image/jpeg', this.preserveQuality.checked ? 0.9 : 0.7);
            
            if (i > 0) {
                pdf.addPage();
            }
            
            // Calculate dimensions for PDF (in mm)
            const pdfWidth = 210; // A4 width in mm
            const pdfHeight = (viewport.height / viewport.width) * pdfWidth;
            
            pdf.addImage(
                imageData,
                'JPEG',
                0, 0,
                pdfWidth, pdfHeight,
                undefined,
                'FAST'
            );
        }
        
        // Generate PDF
        const pdfData = pdf.output('arraybuffer');
        const blob = new Blob([pdfData], { type: 'application/pdf' });
        
        // Generate filename
        const originalName = this.originalFile.name.replace('.pdf', '');
        let filename;
        
        if (this.splitMode === 'single') {
            const pageNum = pages[0];
            if (this.namingCustom.checked) {
                const prefix = this.filePrefix.value.trim() || 'Document';
                filename = `${prefix}_page_${pageNum}.pdf`;
            } else {
                filename = `${originalName}_page_${pageNum}.pdf`;
            }
        } else if (this.splitMode === 'range') {
            const rangeIndex = this.ranges.findIndex(range => 
                range.from === pages[0] && range.to === pages[pages.length - 1]
            );
            filename = `${originalName}_part_${rangeIndex + 1}.pdf`;
        } else {
            filename = `${originalName}_page_${pages[0]}.pdf`;
        }
        
        // Store generated file
        this.generatedFiles.push({
            index: index,
            filename: filename,
            blob: blob,
            pages: pages,
            size: blob.size
        });
        
        // Add to results list
        this.addToResultsList(this.generatedFiles[this.generatedFiles.length - 1]);
    }
    
    addToResultsList(file) {
        const fileElement = document.createElement('div');
        fileElement.className = 'result-file';
        
        const pagesText = file.pages.length === 1 ? 
            `Page ${file.pages[0]}` : 
            `Pages ${file.pages[0]}-${file.pages[file.pages.length - 1]}`;
        
        fileElement.innerHTML = `
            <i class="fas fa-file-pdf"></i>
            <div class="result-info">
                <div class="result-name">${file.filename}</div>
                <div class="result-pages">${pagesText} • ${this.formatFileSize(file.size)}</div>
            </div>
            <button class="result-download" data-index="${file.index - 1}" title="Télécharger">
                <i class="fas fa-download"></i>
            </button>
        `;
        
        this.resultsList.appendChild(fileElement);
        
        // Add download event
        fileElement.querySelector('.result-download').addEventListener('click', (e) => {
            const index = parseInt(e.currentTarget.dataset.index);
            this.downloadSingleFile(index);
        });
    }
    
    showResults() {
        this.resultsMessage.textContent = `${this.generatedFiles.length} fichier${this.generatedFiles.length !== 1 ? 's' : ''} généré${this.generatedFiles.length !== 1 ? 's' : ''}`;
        this.resultsPanel.style.display = 'block';
        this.resultsPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    
    hideResults() {
        this.resultsPanel.style.display = 'none';
        this.resultsList.innerHTML = '';
        this.generatedFiles = [];
    }
    
    updateStatus(message) {
        this.statusText.textContent = message;
    }
    
    async downloadAllFiles() {
        if (this.generatedFiles.length === 0) return;
        
        this.showLoading('Création de l\'archive ZIP...');
        
        try {
            const zip = new JSZip();
            
            // Add all files to zip
            this.generatedFiles.forEach((file, index) => {
                zip.file(file.filename, file.blob);
            });
            
            // Generate zip file
            const content = await zip.generateAsync({ type: 'blob' });
            
            // Download zip
            const zipName = `${this.originalFile.name.replace('.pdf', '')}_split.zip`;
            saveAs(content, zipName);
            
            this.showSuccessMessage('Archive ZIP téléchargée !');
            
        } catch (error) {
            console.error('Erreur lors de la création du ZIP:', error);
            alert('Erreur lors de la création de l\'archive ZIP.');
        } finally {
            this.hideLoading();
        }
    }
    
    downloadIndividualFiles() {
        // Trigger download for each file individually
        this.generatedFiles.forEach((file, index) => {
            setTimeout(() => {
                this.downloadSingleFile(index);
            }, index * 100); // Small delay between downloads
        });
        
        this.showSuccessMessage('Téléchargement des fichiers...');
    }
    
    downloadSingleFile(index) {
        const file = this.generatedFiles[index];
        if (!file) return;
        
        const url = URL.createObjectURL(file.blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = file.filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }
    
    resetFile() {
        this.pdfDoc = null;
        this.totalPages = 0;
        this.pageThumbnails = [];
        this.selectedPages.clear();
        this.generatedFiles = [];
        
        // Reset UI
        this.uploadContent.style.display = 'block';
        this.fileInfo.style.display = 'none';
        this.pagesVisualization.style.display = 'none';
        this.splitBtn.disabled = true;
        this.pdfInput.value = '';
        
        // Reset ranges
        this.ranges = [{ from: 1, to: 1 }];
        this.updateRangesList();
        
        // Hide results
        this.hideResults();
        
        // Reset status
        this.updateStatus('Prêt à fractionner');
        this.updatePagesSummary();
    }
    
    showLoading(message = 'Traitement en cours...') {
        this.splitBtn.disabled = true;
        const btnText = this.splitBtn.querySelector('span');
        const loading = this.splitBtn.querySelector('.loading');
        
        if (btnText) btnText.style.display = 'none';
        if (loading) {
            loading.style.display = 'flex';
            const span = loading.querySelector('span');
            if (span && message) span.textContent = message;
        }
    }
    
    hideLoading() {
        this.splitBtn.disabled = !this.pdfDoc;
        const btnText = this.splitBtn.querySelector('span');
        const loading = this.splitBtn.querySelector('.loading');
        
        if (btnText) btnText.style.display = 'block';
        if (loading) loading.style.display = 'none';
    }
    
    updateProgress(current, total) {
        const percent = Math.round((current / total) * 100);
        const loadingText = document.querySelector('.loading span');
        if (loadingText) {
            loadingText.textContent = `Fractionnement en cours... ${percent}%`;
        }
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
    window.pdfSplitter = new PDFSplitter();
});