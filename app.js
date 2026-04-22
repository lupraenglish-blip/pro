document.addEventListener('DOMContentLoaded', () => {
    // Basic elements
    const addBookBtn = document.getElementById('addBookBtn');
    const closeModalBtn = document.getElementById('closeModalBtn');
    const modal = document.getElementById('addBookModal');
    const form = document.getElementById('addBookForm');
    const booksGrid = document.getElementById('booksGrid');
    const searchInput = document.getElementById('searchInput');
    const topFavoritesBtn = document.getElementById('topFavoritesBtn');
    
    let showFavoritesOnly = false;

    // Toggle favorites filter
    topFavoritesBtn.addEventListener('click', () => {
        showFavoritesOnly = !showFavoritesOnly;
        
        // Update button text/icon based on state
        if(showFavoritesOnly) {
            topFavoritesBtn.classList.add('active-filter');
            topFavoritesBtn.innerHTML = '<i class="fa-solid fa-home"></i> الرئيسية';
            document.getElementById('pageTitle').textContent = 'المفضلة';
        } else {
            topFavoritesBtn.classList.remove('active-filter');
            topFavoritesBtn.innerHTML = '<i class="fa-regular fa-heart"></i> المفضلات';
            document.getElementById('pageTitle').textContent = 'الكتب المضافة حديثاً';
        }
        
        loadBooks(searchInput.value);
    });

    // Initialize LocalForage (IndexedDB wrapper)
    localforage.config({
        name: 'DigitalLibrary',
        storeName: 'books'
    });

    // File input preview handling
    const fileBoxes = document.querySelectorAll('.file-upload-box');
    fileBoxes.forEach(box => {
        const input = box.querySelector('input[type="file"]');
        const span = box.querySelector('span');
        
        input.addEventListener('change', (e) => {
            if (e.target.files.length > 0) {
                box.classList.add('has-file');
                span.textContent = e.target.files[0].name;
            } else {
                box.classList.remove('has-file');
                if(input.accept.includes('image')) span.textContent = 'اختر صورة أو اسحبها هنا';
                else span.textContent = 'اختر ملف PDF أو اسحبه هنا';
            }
        });
    });

    // Modal behavior
    addBookBtn.addEventListener('click', () => modal.classList.remove('hidden'));
    closeModalBtn.addEventListener('click', () => modal.classList.add('hidden'));
    modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.classList.add('hidden');
    });

    // Convert file to Base64 (needed for IndexedDB easy storage)
    const fileToBase64 = (file) => {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.readAsDataURL(file);
            reader.onload = () => resolve(reader.result);
            reader.onerror = error => reject(error);
        });
    };

    // Load books
    const loadBooks = async (searchQuery = '') => {
        try {
            const books = await localforage.getItem('booksArray') || [];
            booksGrid.innerHTML = '';

            let filteredBooks = books.filter(book => 
                book.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                book.author.toLowerCase().includes(searchQuery.toLowerCase())
            );

            if (showFavoritesOnly) {
                filteredBooks = filteredBooks.filter(book => book.isFavorite);
            }

            if (filteredBooks.length === 0) {
                booksGrid.innerHTML = `
                    <div class="empty-state">
                        <i class="fa-solid fa-book-open"></i>
                        <h3>لا توجد كتب هنا بعد!</h3>
                        <p>اضغط على "إضافة كتاب" للبدء في بناء مكتبتك.</p>
                    </div>
                `;
                return;
            }

            filteredBooks.reverse().forEach(book => {
                const card = document.createElement('div');
                card.className = 'book-card glass';
                card.innerHTML = `
                    <img src="${book.cover}" alt="غلاف ${book.title}" class="book-cover">
                    <div class="book-info">
                        <h3 class="book-title" title="${book.title}">${book.title}</h3>
                        <p class="book-author">${book.author}</p>
                        <div class="book-actions">
                            <button class="btn-action btn-favorite ${book.isFavorite ? 'active' : ''}" onclick="toggleFavorite('${book.id}')" title="المفضلة">
                                <i class="${book.isFavorite ? 'fa-solid' : 'fa-regular'} fa-heart"></i>
                            </button>
                            <button class="btn-action btn-download" onclick="downloadBook('${book.id}')" title="تحميل">
                                <i class="fa-solid fa-download"></i>
                            </button>
                            <button class="btn-action btn-delete" onclick="deleteBook('${book.id}')" title="حذف">
                                <i class="fa-solid fa-trash"></i>
                            </button>
                        </div>
                    </div>
                `;
                booksGrid.appendChild(card);
            });
        } catch (error) {
            console.error("Error loading books:", error);
            booksGrid.innerHTML = '<div class="empty-state">حدث خطأ أثناء تحميل الكتب.</div>';
        }
    };

    // Form submission
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const title = document.getElementById('bookTitle').value;
        const author = document.getElementById('bookAuthor').value;
        const coverFile = document.getElementById('bookCover').files[0];
        const pdfFile = document.getElementById('bookPdf').files[0];

        if (!coverFile || !pdfFile) {
            alert('الرجاء اختيار صورة الغلاف وملف الكتاب');
            return;
        }

        const submitBtn = form.querySelector('button[type="submit"]');
        const originalText = submitBtn.textContent;
        submitBtn.textContent = 'جاري الحفظ...';
        submitBtn.disabled = true;

        try {
            const coverBase64 = await fileToBase64(coverFile);
            const pdfBase64 = await fileToBase64(pdfFile);

            const newBook = {
                id: Date.now().toString(),
                title,
                author,
                cover: coverBase64,
                pdf: pdfBase64,
                pdfName: pdfFile.name,
                isFavorite: false,
                dateAdded: new Date().toISOString()
            };

            const books = await localforage.getItem('booksArray') || [];
            books.push(newBook);
            await localforage.setItem('booksArray', books);

            form.reset();
            fileBoxes.forEach(box => {
                box.classList.remove('has-file');
                const span = box.querySelector('span');
                const isImg = box.querySelector('input').accept.includes('image');
                span.textContent = isImg ? 'اختر صورة أو اسحبها هنا' : 'اختر ملف PDF أو اسحبه هنا';
            });
            
            modal.classList.add('hidden');
            loadBooks();
        } catch (error) {
            console.error("Error saving book:", error);
            alert('حدث خطأ أثناء حفظ الكتاب. قد يكون الملف كبيراً جداً.');
        } finally {
            submitBtn.textContent = originalText;
            submitBtn.disabled = false;
        }
    });

    // Delete Book globally
    window.deleteBook = async (id) => {
        if(confirm('هل أنت متأكد أنك تريد حذف هذا الكتاب؟')) {
            const books = await localforage.getItem('booksArray') || [];
            const updatedBooks = books.filter(b => b.id !== id);
            await localforage.setItem('booksArray', updatedBooks);
            loadBooks(searchInput.value);
        }
    };

    // Download Book globally
    window.downloadBook = async (id) => {
        const books = await localforage.getItem('booksArray') || [];
        const book = books.find(b => b.id === id);
        if (book) {
            const link = document.createElement('a');
            link.href = book.pdf;
            link.download = book.pdfName || `${book.title}.pdf`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        }
    };

    // Toggle Favorite globally
    window.toggleFavorite = async (id) => {
        const books = await localforage.getItem('booksArray') || [];
        const bookIndex = books.findIndex(b => b.id === id);
        if (bookIndex !== -1) {
            books[bookIndex].isFavorite = !books[bookIndex].isFavorite;
            await localforage.setItem('booksArray', books);
            loadBooks(searchInput.value);
        }
    };

    // Search
    searchInput.addEventListener('input', (e) => {
        loadBooks(e.target.value);
    });

    // Initial load
    loadBooks();
});
