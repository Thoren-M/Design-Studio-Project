import {
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal
} from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize, timeout } from 'rxjs';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';
import { Material, MaterialService } from '../services/material';

@Component({
  selector: 'app-content-library',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './content-library.html',
  styleUrl: './content-library.css'
})
export class ContentLibrary implements OnInit {
  private materialService = inject(MaterialService);
  private http = inject(HttpClient);
  private destroyRef = inject(DestroyRef);

  materials = signal<Material[]>([]);
  loading = signal(false);
  saving = signal(false);
  deletingId = signal<string | null>(null);
  editingId = signal<string | null>(null);
  successMessage = signal('');
  errorMessage = signal('');
  searchTerm = signal('');

  selectedAudio = signal<File | null>(null);
  transcribing = signal(false);
  transcript = signal('');
  transcriptionError = signal('');
  transcriptionMessage = signal('');

  busy = computed(() =>
    this.saving() ||
    this.deletingId() !== null ||
    this.transcribing()
  );

  filteredMaterials = computed(() => {
    const query = this.searchTerm().trim().toLowerCase();

    return this.materials().filter(material =>
      !query ||
      [material.title, material.course, material.content].some(value =>
        value.toLowerCase().includes(query)
      )
    );
  });

  contentLibraryForm = new FormGroup({
    title: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required]
    }),
    course: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required]
    }),
    content: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required]
    })
  });

  submittedMaterial: {
    title: string;
    course: string;
    content: string;
  } | null = null;

  ngOnInit() {
    this.loadMaterials();
  }

  selectAudio(event: Event) {
    if (this.busy()) return;

    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] || null;

    this.selectedAudio.set(null);
    this.transcript.set('');
    this.transcriptionError.set('');
    this.transcriptionMessage.set('');

    if (!file) return;

    if (file.size === 0 || file.size > 10 * 1024 * 1024) {
      this.transcriptionError.set(
        'Choose a non-empty audio file that is 10 MB or smaller.'
      );
      input.value = '';
      return;
    }

    const allowedTypes = [
      'audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/x-wav',
      'audio/flac', 'audio/ogg', 'audio/webm',
      'audio/mp4', 'audio/x-m4a'
    ];

    if (!allowedTypes.includes(file.type)) {
      this.transcriptionError.set(
        'Choose an MP3, WAV, FLAC, OGG, WebM, or M4A audio file.'
      );
      input.value = '';
      return;
    }

    this.selectedAudio.set(file);
  }

  transcribeAudio() {
    const file = this.selectedAudio();
    if (!file || this.busy()) return;

    this.transcriptionError.set('');
    this.transcriptionMessage.set('');
    this.transcript.set('');
    this.transcribing.set(true);

    const payload = new FormData();
    payload.append('audio', file);

    this.http.post<{ transcript: string }>(
      'http://localhost:3000/api/transcribe',
      payload
    ).pipe(
      timeout(120000),
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.transcribing.set(false))
    ).subscribe({
      next: response => {
        const text = response.transcript?.trim();

        if (!text) {
          this.transcriptionError.set(
            'No transcript was returned. Try another recording.'
          );
          return;
        }

        this.transcript.set(text);
        this.transcriptionMessage.set(
          'Transcription complete. Review it before adding it to your notes.'
        );
      },
      error: (error: unknown) => {
        if (error instanceof HttpErrorResponse) {
          this.transcriptionError.set(
            error.status === 0
              ? 'Unable to reach the backend. Check that it is running.'
              : error.error?.message || 'Unable to transcribe this recording.'
          );
        } else {
          this.transcriptionError.set(
            'Transcription timed out. Try a shorter recording.'
          );
        }
      }
    });
  }

  updateTranscript(event: Event) {
    this.transcript.set(
      (event.target as HTMLTextAreaElement).value
    );
  }

  addTranscriptToNotes() {
    const text = this.transcript().trim();
    if (!text || this.busy()) return;

    const control = this.contentLibraryForm.controls.content;
    const current = control.value.trim();

    control.setValue(current ? `${current}\n\n${text}` : text);
    control.markAsDirty();
    control.markAsTouched();

    this.transcript.set('');
    this.transcriptionMessage.set(
      'Transcript added to notes. Enter a title and course, then save the material.'
    );
  }

  updateSearch(event: Event) {
    this.searchTerm.set((event.target as HTMLInputElement).value);
  }

  clearSearch() {
    this.searchTerm.set('');
  }

  loadMaterials() {
    if (this.loading() || this.busy()) return;

    this.loading.set(true);
    this.errorMessage.set('');

    this.materialService.getMaterials().subscribe({
      next: materials => {
        this.materials.set(materials);
        this.loading.set(false);
      },
      error: () => {
        this.errorMessage.set(
          'Unable to load materials. Check that the backend is running.'
        );
        this.loading.set(false);
      }
    });
  }

  onSubmit() {
    if (this.busy()) return;

    this.successMessage.set('');
    this.errorMessage.set('');

    const data = this.contentLibraryForm.getRawValue();
    const values = {
      title: data.title.trim(),
      course: data.course.trim(),
      content: data.content.trim()
    };

    this.contentLibraryForm.setValue(values);

    if (this.contentLibraryForm.invalid) {
      this.contentLibraryForm.markAllAsTouched();
      return;
    }

    this.saving.set(true);
    const id = this.editingId();
    const request = id
      ? this.materialService.updateMaterial(id, values)
      : this.materialService.createMaterial(values);

    request.subscribe({
      next: savedMaterial => {
        this.materials.update(materials =>
          id
            ? materials.map(material =>
                material._id === id ? savedMaterial : material
              )
            : [savedMaterial, ...materials]
        );

        this.contentLibraryForm.reset();
        this.editingId.set(null);
        this.submittedMaterial = savedMaterial;
        this.saving.set(false);
        this.transcriptionMessage.set('');

        this.successMessage.set(
          id
            ? 'Material updated successfully.'
            : 'Material created successfully.'
        );
      },
      error: () => {
        this.errorMessage.set(
          'Unable to save the material. Please try again.'
        );
        this.saving.set(false);
      }
    });
  }

  editMaterial(material: Material) {
    if (this.busy()) return;

    this.editingId.set(material._id);
    this.contentLibraryForm.reset({
      title: material.title,
      course: material.course,
      content: material.content
    });

    this.submittedMaterial = null;
    this.successMessage.set('');
    this.errorMessage.set('');
    this.transcript.set('');
    this.transcriptionMessage.set('');
    this.transcriptionError.set('');
  }

  deleteMaterial(material: Material) {
    if (this.busy()) return;
    if (!window.confirm(`Delete "${material.title}"?`)) return;

    this.successMessage.set('');
    this.errorMessage.set('');
    this.deletingId.set(material._id);

    this.materialService.deleteMaterial(material._id).subscribe({
      next: () => {
        this.materials.update(materials =>
          materials.filter(item => item._id !== material._id)
        );

        if (this.editingId() === material._id) {
          this.contentLibraryForm.reset();
          this.editingId.set(null);
        }

        this.submittedMaterial = null;
        this.deletingId.set(null);
        this.successMessage.set('Material deleted successfully.');
      },
      error: () => {
        this.errorMessage.set(
          'Unable to delete the material. Please try again.'
        );
        this.deletingId.set(null);
      }
    });
  }

  resetForm() {
    if (this.busy()) return;

    this.contentLibraryForm.reset();
    this.editingId.set(null);
    this.submittedMaterial = null;
    this.successMessage.set('');
    this.errorMessage.set('');
    this.transcript.set('');
    this.transcriptionError.set('');
    this.transcriptionMessage.set('');
  }
}