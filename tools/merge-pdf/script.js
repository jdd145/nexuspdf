class PDFMerger {
    constructor() {
        this.files = [];
        this.mergedPdf = null;
        this.sortableInstance = null;
        
        this.initialize();
    }
    
    initialize() {
        this.initializeElements();
        this.bindEvents();
        this.setupDragAndDrop();
        
        // Configurer PDF.js
        if (typeof pdfjsLib !== 'undefined') {
            pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.16.105/pdf.worker.min.js';
        }
    }
    
    initializeElements() {
        this.dropZone = document.getElementById('dropZone');
        this.uploadContent = document.getElementById('uploadContent');
        this.pdfInput = document.getElementById('pdfInput');
        this.filesList = document.getElementById('filesList');
        this.emptyListMessage = document.getElementById('emptyListMessage');
        this.filesStats = document.getElementById('filesStats');
        this.totalFilesCount = document.getElementById('totalFilesCount');
        this.totalPagesCount = document.getElementById('totalPagesCount');
        this.totalSizeCount = document.getElementById('totalSizeCount');
        this.previewOrder = document.getElementById('previewOrder');
        this.mergeBtn = document.getElementById('mergeBtn');
        this.downloadBtn = document.getElementById('downloadBtn');
        this.newMergeBtn = document.getElementById('newMergeBtn');
        this.addMoreBtn = document.getElementById('addMoreBtn');
        this.resultsSection = document.getElementById('resultsSection');
        this.resultFileCount = document.getElementById('resultFileCount');
        this.resultPageCount = document.getElementById('resultPageCount');
        this.resultSize = document.getElementById('resultSize');
        this.resultMessage = document.getElementById('resultMessage');
        
        // Navigation des étapes
        this.step1 = document.getElementById('step1');
        this.step2 = document.getElementById('step2');
        this.step3 = document.getElementById('step3');
    }
    
    bindEvents() {
        // Upload de fichiers
        this.pdfInput.addEventListener('change', (e) => this.handleFiles(e.target.files));
        this.addMoreBtn.addEventListener('click', () => this.pdfInput.click());
        
        // Boutons d'action
        this.mergeBtn.addEventListener('click', () => this.mergeFiles());
        this.downloadBtn.addEventListener('click', () => this.downloadMergedPDF());
        this.newMergeBtn.addEventListener('click', () => this.reset());
        
        // Navigation des étapes
        this.showStep(1);
    }
    
    setupDragAndDrop() {
        // Glisser-déposer pour upload
        this.dropZone.addEventListener('dragover', (e) => {
            e.preventDefault();
            this.dropZone.classList.add('dragover');
        });
        
        this.dropZone.addEventListener('dragleave', () => {
            this.dropZone.classList.remove('dragover');
        });
        
        this.dropZone.addEventListener('drop', (e) => {
            e.preventDefault();
            this.dropZone.classList.remove('dragover');
            
            const files = e.dataTransfer.files;
            if (files.length > 0) {
                this.handleFiles(files);
            }
        });
        
        // Clic sur la zone d'upload
        this.uploadContent.addEventListener('click', () => {
            this.pdfInput.click();
        });
    }
    
    async handleFiles(fileList) {
        const files = Array.from(fileList).filter(file => file.type === 'application/pdf');
        
        if (files.length === 0) {
            this.showNotification('Veuillez sélectionner des fichiers PDF valides.', 'error');
            return;
        }
        
        // Vérifier la taille totale
        const totalSize = files.reduce((sum, file) => sum + file.size, 0);
        if (totalSize > 200 * 1024 * 1024) { // 200 MB max
            this.showNotification('La taille totale des fichiers dépasse 200 Mo.', 'error');
            return;
        }
        
        this.showLoading(true);
        
        try {
            for (const file of files) {
                await this.addFile(file);
            }
            
            this.updateUI();
            this.showStep(2);
            
            this.showNotification(`${files.length} fichier(s) ajouté(s) avec succès.`, 'success');
            
        } catch (error) {
            console.error('Erreur lors de l\'ajout des fichiers:', error);
            this.showNotification('Erreur lors de l\'analyse des fichiers.', 'error');
        } finally {
            this.showLoading(false);
        }
    }
    
    async addFile(file) {
        return new Promise(async (resolve, reject) => {
            try {
                // Générer un ID unique
                const id = Date.now() + Math.random().toString(36).substr(2, 9);
                
                // Charger le PDF pour obtenir le nombre de pages
                const arrayBuffer = await file.arrayBuffer();
                const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
                const pdfDoc = await loadingTask.promise;
                const numPages = pdfDoc.numPages;
                
                // Ajouter le fichier
                this.files.push({
                    id: id,
                    file: file,
                    name: file.name,
                    size: file.size,
                    pages: numPages,
                    data: arrayBuffer,
                    order: this.files.length
                });
                
                resolve();
            } catch (error) {
                reject(error);
            }
        });
    }
    
    updateUI() {
        // Mettre à jour la liste des fichiers
        this.renderFilesList();
        
        // Mettre à jour les statistiques
        this.updateStats();
        
        // Mettre à jour l'aperçu
        this.updatePreview();
        
        // Activer/désactiver le bouton de fusion
        this.mergeBtn.disabled = this.files.length < 2;
    }
    
    renderFilesList() {
        if (this.files.length === 0) {
            this.emptyListMessage.style.display = 'flex';
            this.filesStats.style.display = 'none';
            this.filesList.innerHTML = '';
            return;
        }
        
        this.emptyListMessage.style.display = 'none';
        this.filesStats.style.display = 'flex';
        
        let html = '';
        
        this.files.forEach((file, index) => {
            html += `
                <div class="file-item" data-id="${file.id}">
                    <div class="file-col">
                        <div class="drag-handle">
                            <i class="fas fa-grip-vertical"></i>
                        </div>
                        <div class="file-icon">
                            <i class="fas fa-file-pdf"></i>
                        </div>
                        <div class="file-info">
                            <div class="file-name">${this.truncateFileName(file.name)}</div>
                            <div class="file-meta">
                                <span>${this.formatFileSize(file.size)}</span>
                                <span>•</span>
                                <span>${file.pages} page${file.pages > 1 ? 's' : ''}</span>
                            </div>
                        </div>
                    </div>
                    <div class="pages-col">${file.pages}</div>
                    <div class="size-col">${this.formatFileSize(file.size)}</div>
                    <div class="actions-col">
                        <button class="action-btn move up" onclick="pdfMerger.moveFile('${file.id}', 'up')" title="Déplacer vers le haut">
                            <i class="fas fa-arrow-up"></i>
                        </button>
                        <button class="action-btn move down" onclick="pdfMerger.moveFile('${file.id}', 'down')" title="Déplacer vers le bas">
                            <i class="fas fa-arrow-down"></i>
                        </button>
                        <button class="action-btn remove" onclick="pdfMerger.removeFile('${file.id}')" title="Supprimer">
                            <i class="fas fa-times"></i>
                        </button>
                    </div>
                </div>
            `;
        });
        
        this.filesList.innerHTML = html;
        
        // Initialiser Sortable.js pour le glisser-déposer
        if (this.sortableInstance) {
            this.sortableInstance.destroy();
        }
        
        this.sortableInstance = new Sortable(this.filesList, {
            animation: 150,
            handle: '.drag-handle',
            onEnd: (evt) => {
                this.reorderFiles(evt.oldIndex, evt.newIndex);
            }
        });
    }
    
    updateStats() {
        const totalFiles = this.files.length;
        const totalPages = this.files.reduce((sum, file) => sum + file.pages, 0);
        const totalSize = this.files.reduce((sum, file) => sum + file.size, 0);
        
        this.totalFilesCount.textContent = totalFiles;
        this.totalPagesCount.textContent = totalPages;
        this.totalSizeCount.textContent = this.formatFileSize(totalSize);
    }
    
    updatePreview() {
        let html = '';
        
        this.files.forEach((file, index) => {
            html += `
                <div class="preview-item">
                    <div class="preview-number">${index + 1}</div>
                    <div class="preview-name" title="${file.name}">${this.truncateFileName(file.name, 30)}</div>
                </div>
            `;
        });
        
        this.previewOrder.innerHTML = html;
    }
    
    moveFile(id, direction) {
        const index = this.files.findIndex(f => f.id === id);
        
        if (direction === 'up' && index > 0) {
            [this.files[index], this.files[index - 1]] = [this.files[index - 1], this.files[index]];
            this.updateUI();
        } else if (direction === 'down' && index < this.files.length - 1) {
            [this.files[index], this.files[index + 1]] = [this.files[index + 1], this.files[index]];
            this.updateUI();
        }
    }
    
    removeFile(id) {
        const index = this.files.findIndex(f => f.id === id);
        if (index !== -1) {
            this.files.splice(index, 1);
            this.updateUI();
            
            if (this.files.length === 0) {
                this.showStep(1);
            }
        }
    }
    
    reorderFiles(oldIndex, newIndex) {
        const [removed] = this.files.splice(oldIndex, 1);
        this.files.splice(newIndex, 0, removed);
        this.updateUI();
    }
    
    async mergeFiles() {
        if (this.files.length < 2) {
            this.showNotification('Ajoutez au moins 2 fichiers pour fusionner.', 'error');
            return;
        }
        
        this.showLoading(true, 'Fusion en cours...');
        
        try {
            const { PDFDocument } = PDFLib;
            const mergedPdf = await PDFDocument.create();
            
            // Ajouter les pages de chaque PDF
            for (const file of this.files) {
                const pdfDoc = await PDFDocument.load(file.data);
                const pages = await mergedPdf.copyPages(pdfDoc, pdfDoc.getPageIndices());
                pages.forEach(page => mergedPdf.addPage(page));
            }
            
            // Sauvegarder le PDF fusionné
            const mergedBytes = await mergedPdf.save();
            this.mergedPdf = new Blob([mergedBytes], { type: 'application/pdf' });
            
            // Afficher les résultats
            this.showResults();
            this.showStep(3);
            
        } catch (error) {
            console.error('Erreur lors de la fusion:', error);
            this.showNotification('Erreur lors de la fusion des fichiers.', 'error');
        } finally {
            this.showLoading(false);
        }
    }
    
    showResults() {
        const totalPages = this.files.reduce((sum, file) => sum + file.pages, 0);
        const mergedSize = this.mergedPdf.size;
        
        this.resultFileCount.textContent = this.files.length;
        this.resultPageCount.textContent = totalPages;
        this.resultSize.textContent = this.formatFileSize(mergedSize);
        this.resultMessage.textContent = `Vos ${this.files.length} fichiers (${totalPages} pages) ont été fusionnés avec succès.`;
        
        this.resultsSection.style.display = 'block';
        
        // Scroll vers les résultats
        setTimeout(() => {
            this.resultsSection.scrollIntoView({ behavior: 'smooth' });
        }, 100);
    }
    
    downloadMergedPDF() {
        if (!this.mergedPdf) return;
        
        const url = URL.createObjectURL(this.mergedPdf);
        const a = document.createElement('a');
        a.href = url;
        
        // Générer un nom de fichier
        const date = new Date().toISOString().split('T')[0];
        a.download = `fusion-pdf-${date}.pdf`;
        
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        
        URL.revokeObjectURL(url);
        
        this.showNotification('Téléchargement terminé !', 'success');
    }
    
    reset() {
        this.files = [];
        this.mergedPdf = null;
        this.updateUI();
        this.showStep(1);
        this.resultsSection.style.display = 'none';
        this.pdfInput.value = '';
    }
    
    showStep(stepNumber) {
        // Masquer toutes les étapes
        this.step1.classList.remove('active');
        this.step2.classList.remove('active');
        this.step3.classList.remove('active');
        
        // Afficher l'étape active
        if (stepNumber === 1) {
            this.step1.classList.add('active');
        } else if (stepNumber === 2) {
            this.step2.classList.add('active');
        } else if (stepNumber === 3) {
            this.step3.classList.add('active');
        }
        
        // Scroll vers l'étape active
        setTimeout(() => {
            document.querySelector('.step-section.active').scrollIntoView({ 
                behavior: 'smooth', 
                block: 'start' 
            });
        }, 100);
    }
    
    showLoading(show, message = '') {
        const mergeBtnText = this.mergeBtn.querySelector('span');
        const loadingSpinner = this.mergeBtn.querySelector('.loading-spinner');
        
        if (show) {
            this.mergeBtn.disabled = true;
            mergeBtnText.style.opacity = '0.5';
            loadingSpinner.style.display = 'block';
            
            if (message) {
                mergeBtnText.textContent = message;
            }
        } else {
            this.mergeBtn.disabled = this.files.length < 2;
            mergeBtnText.style.opacity = '1';
            loadingSpinner.style.display = 'none';
            mergeBtnText.textContent = 'Fusionner les PDF';
        }
    }
    
    showNotification(message, type = 'info') {
        // Supprimer les notifications existantes
        const existingNotifications = document.querySelectorAll('.notification');
        existingNotifications.forEach(notification => notification.remove());
        
        // Créer la notification
        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
        notification.innerHTML = `
            <i class="fas fa-${type === 'success' ? 'check-circle' : 'exclamation-circle'}"></i>
            <span>${message}</span>
        `;
        
        // Styles de la notification
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: ${type === 'success' ? 'var(--success)' : type === 'error' ? 'var(--danger)' : 'var(--primary)'};
            color: white;
            padding: 1rem 1.5rem;
            border-radius: var(--radius);
            display: flex;
            align-items: center;
            gap: 0.75rem;
            box-shadow: var(--shadow-lg);
            z-index: 9999;
            animation: slideIn 0.3s ease;
            max-width: 400px;
        `;
        
        document.body.appendChild(notification);
        
        // Ajouter l'animation
        const style = document.createElement('style');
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
        
        // Supprimer après 3 secondes
        setTimeout(() => {
            notification.style.animation = 'slideOut 0.3s ease';
            setTimeout(() => {
                if (notification.parentNode) {
                    notification.remove();
                }
                if (style.parentNode) {
                    style.remove();
                }
            }, 300);
        }, 3000);
    }
    
    formatFileSize(bytes) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
    }
    
    truncateFileName(name, maxLength = 40) {
        if (name.length <= maxLength) return name;
        return name.substring(0, maxLength) + '...';
    }
}

// Initialiser l'application
document.addEventListener('DOMContentLoaded', () => {
    window.pdfMerger = new PDFMerger();
});