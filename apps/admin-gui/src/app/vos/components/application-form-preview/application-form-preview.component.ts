import { MatTooltip } from '@angular/material/tooltip';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { MatSelectModule } from '@angular/material/select';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { CommonModule } from '@angular/common';
import { Component, HostBinding, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { ApplicationFormItem, RegistrarManagerService } from '@perun-web-apps/perun/openapi';
import {
  FormsService,
  ItemWithDefinitionDTO,
  Option,
} from '@perun-web-apps/perun/registrar-openapi';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { TranslateService, TranslateModule } from '@ngx-translate/core';
import { EntityStorageService, StoreService } from '@perun-web-apps/perun/services';
import {
  AttributeValueListComponent,
  AttributeValueMapComponent,
} from '@perun-web-apps/perun/components';
import { SanitizeHtmlPipe } from '@perun-web-apps/perun/pipes';

@Component({
  imports: [
    CommonModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatSelectModule,
    FormsModule,
    ReactiveFormsModule,
    MatProgressSpinnerModule,
    TranslateModule,
    MatTooltip,
    AttributeValueListComponent,
    AttributeValueMapComponent,
    SanitizeHtmlPipe,
  ],
  standalone: true,
  selector: 'app-application-form-preview',
  templateUrl: './application-form-preview.component.html',
  styleUrls: ['./application-form-preview.component.scss'],
})
export class ApplicationFormPreviewComponent implements OnInit {
  @HostBinding('class.router-component') true;

  loading = true;
  applicationFormItems: ApplicationFormItem[] = [];
  currentLanguage = 'en';
  languages = ['en'];
  initialPage = true;
  mapForCombobox: Map<number, string> = new Map();

  constructor(
    protected route: ActivatedRoute,
    private translate: TranslateService,
    private store: StoreService,
    private registrarManager: RegistrarManagerService,
    private formsService: FormsService,
    private entityStorageService: EntityStorageService,
  ) {}

  ngOnInit(): void {
    this.languages = this.store.getProperty('supported_languages');
    this.route.queryParamMap.subscribe((params) => {
      this.loading = true;
      this.loadItems(params.get('formId')).subscribe({
        next: (items) => {
          this.applicationFormItems = items;
          this.loading = false;
        },
        error: () => (this.loading = false),
      });
    });
  }

  switchToInitial(): void {
    this.initialPage = true;
  }

  switchToExtension(): void {
    this.initialPage = false;
  }

  getLocalizedOptions(applicationFormItem: ApplicationFormItem): string[] {
    if (applicationFormItem.i18n[this.currentLanguage]) {
      const options = applicationFormItem.i18n[this.currentLanguage].options;
      if (options !== null && options !== '') {
        const labels: string[] = [];
        for (const item of options.split('|')) {
          labels.push(item.split('#')[1]);
        }
        return labels;
      }
    }
    return [];
  }

  isValid(applicationFormItem: ApplicationFormItem): boolean {
    if (applicationFormItem.forDelete) {
      return false;
    }
    for (const type of applicationFormItem.applicationTypes) {
      if (type === 'INITIAL' && this.initialPage) {
        return true;
      }
      if (type === 'EXTENSION' && !this.initialPage) {
        return true;
      }
    }
    return false;
  }

  disabledTooltip(item: ApplicationFormItem): string {
    let messStart: string;
    let dep: string;
    let messEnd: string;
    switch (item.disabled) {
      case 'ALWAYS':
        return this.translate.instant(
          'VO_DETAIL.SETTINGS.APPLICATION_FORM.PREVIEW_PAGE.DISABLED_HIDDEN_ICON.ALWAYS_DISABLED',
        ) as string;
      case 'IF_PREFILLED':
        messStart = this.translate.instant(
          'VO_DETAIL.SETTINGS.APPLICATION_FORM.PREVIEW_PAGE.DISABLED_HIDDEN_ICON.DISABLED_WHEN',
        ) as string;
        dep =
          item.hiddenDependencyItemId === null
            ? ''
            : this.applicationFormItems.find((i) => i.id === item.disabledDependencyItemId)
                .shortname;
        messEnd = this.translate.instant(
          'VO_DETAIL.SETTINGS.APPLICATION_FORM.PREVIEW_PAGE.DISABLED_HIDDEN_ICON.IS_PREFILLED',
        ) as string;
        return `${messStart} ${dep} ${messEnd}`;
      case 'IF_EMPTY':
        messStart = this.translate.instant(
          'VO_DETAIL.SETTINGS.APPLICATION_FORM.PREVIEW_PAGE.DISABLED_HIDDEN_ICON.DISABLED_WHEN',
        ) as string;
        dep =
          item.hiddenDependencyItemId === null
            ? ''
            : this.applicationFormItems.find((i) => i.id === item.disabledDependencyItemId)
                .shortname;
        messEnd = this.translate.instant(
          'VO_DETAIL.SETTINGS.APPLICATION_FORM.PREVIEW_PAGE.DISABLED_HIDDEN_ICON.IS_EMPTY',
        ) as string;
        return `${messStart} ${dep} ${messEnd}`;
      default:
        return '';
    }
  }

  hiddenTooltip(item: ApplicationFormItem): string {
    let messStart: string;
    let dep: string;
    let messEnd: string;
    switch (item.hidden) {
      case 'ALWAYS':
        return this.translate.instant(
          'VO_DETAIL.SETTINGS.APPLICATION_FORM.PREVIEW_PAGE.DISABLED_HIDDEN_ICON.ALWAYS_HIDDEN',
        ) as string;
      case 'IF_PREFILLED':
        messStart = this.translate.instant(
          'VO_DETAIL.SETTINGS.APPLICATION_FORM.PREVIEW_PAGE.DISABLED_HIDDEN_ICON.HIDDEN_WHEN',
        ) as string;
        dep =
          item.hiddenDependencyItemId === null
            ? ''
            : this.applicationFormItems.find((i) => i.id === item.hiddenDependencyItemId).shortname;
        messEnd = this.translate.instant(
          'VO_DETAIL.SETTINGS.APPLICATION_FORM.PREVIEW_PAGE.DISABLED_HIDDEN_ICON.IS_PREFILLED',
        ) as string;
        return `${messStart} ${dep} ${messEnd}`;
      case 'IF_EMPTY':
        messStart = this.translate.instant(
          'VO_DETAIL.SETTINGS.APPLICATION_FORM.PREVIEW_PAGE.DISABLED_HIDDEN_ICON.HIDDEN_WHEN',
        ) as string;
        dep =
          item.hiddenDependencyItemId === null
            ? ''
            : this.applicationFormItems.find((i) => i.id === item.hiddenDependencyItemId).shortname;
        messEnd = this.translate.instant(
          'VO_DETAIL.SETTINGS.APPLICATION_FORM.PREVIEW_PAGE.DISABLED_HIDDEN_ICON.IS_EMPTY',
        ) as string;
        return `${messStart} ${dep} ${messEnd}`;
      default:
        return '';
    }
  }

  getLocalizedLabel(applicationFormItem: ApplicationFormItem): string {
    if (applicationFormItem.i18n[this.currentLanguage]?.label) {
      return (
        applicationFormItem.i18n[this.currentLanguage].label +
        (applicationFormItem.required ? '*' : '')
      );
    }
    return applicationFormItem.shortname + (applicationFormItem.required ? '*' : '');
  }

  getLocalizedHint(applicationFormItem: ApplicationFormItem): string {
    if (applicationFormItem.i18n[this.currentLanguage]) {
      return applicationFormItem.i18n[this.currentLanguage].help;
    }
    return '';
  }

  private loadItems(formId: string | null): Observable<ApplicationFormItem[]> {
    if (formId) {
      return this.formsService
        .getEnrichedItems(formId)
        .pipe(map((items) => this.toLegacyPreviewItems(items)));
    }
    const entity = this.entityStorageService.getEntity();
    return entity.beanName === 'Vo'
      ? this.registrarManager.getFormItemsForVo(entity.id)
      : this.registrarManager.getFormItemsForGroup(entity.id);
  }

  /**
   * The preview renders the legacy ApplicationFormItem shape (with legacy item type names),
   * so new Registrar items are mapped onto it.
   */
  private toLegacyPreviewItems(items: ItemWithDefinitionDTO[]): ApplicationFormItem[] {
    const legacyTypes: Record<string, string> = {
      EMBEDDED_GROUPS: 'EMBEDDED_GROUP_APPLICATION',
      SELECTION_CUSTOM: 'COMBOBOX',
      LOGIN: 'USERNAME',
      VERIFIED_EMAIL: 'VALIDATED_EMAIL',
    };
    return items.map((item) => {
      const definition = item.itemDefinition;
      const options =
        (definition as unknown as { configuration?: { options?: Option[] } }).configuration
          ?.options ?? [];
      const i18n: { [key: string]: { label?: string; help?: string; options?: string } } = {};
      for (const lang of Object.keys(definition.texts ?? {})) {
        i18n[lang] = {
          label: definition.texts[lang]?.label,
          help: definition.texts[lang]?.help,
          options: options
            .map((option) => `${option.value}#${option.labels?.[lang] ?? ''}`)
            .join('|'),
        };
      }
      return {
        id: item.formItemDTO.id as unknown as number,
        shortname: item.formItemDTO.name,
        type: (legacyTypes[definition.type] ?? definition.type) as ApplicationFormItem['type'],
        required: definition.required,
        applicationTypes: definition.flowIds as ApplicationFormItem['applicationTypes'],
        hidden: definition.hidden as ApplicationFormItem['hidden'],
        disabled: definition.disabled as ApplicationFormItem['disabled'],
        hiddenDependencyItemId: null,
        disabledDependencyItemId: null,
        forDelete: false,
        i18n,
      } as ApplicationFormItem;
    });
  }
}
