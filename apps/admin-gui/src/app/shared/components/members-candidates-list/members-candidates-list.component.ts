import { MatTooltip } from '@angular/material/tooltip';
import { TranslateModule } from '@ngx-translate/core';
import {
  CheckboxLabelPipe,
  DisabledCandidateTooltipPipe,
  IsAllSelectedPipe,
  MasterCheckboxLabelPipe,
  MemberStatusIconColorPipe,
  MemberStatusIconPipe,
  UserFullNamePipe,
  UserVoPipe,
} from '@perun-web-apps/perun/pipes';

import { MatCheckboxModule } from '@angular/material/checkbox';
import { CommonModule } from '@angular/common';
import {
  AfterViewInit,
  Component,
  DestroyRef,
  Input,
  OnChanges,
  OnInit,
  ViewChild,
} from '@angular/core';
import { MatSort, MatSortModule } from '@angular/material/sort';
import { MatTableDataSource, MatTableModule } from '@angular/material/table';
import { SelectionModel } from '@angular/cdk/collections';
import { Attribute, Candidate, MemberCandidate, RichUser } from '@perun-web-apps/perun/openapi';
import {
  customDataSourceFilterPredicate,
  customDataSourceSort,
  downloadData,
  getCandidateEmail,
  getDataForExport,
  getExtSourceNameOrOrganizationColumn,
  parseFullName,
  parseUserEmail,
  parseVo,
  TABLE_ITEMS_COUNT_OPTIONS,
} from '@perun-web-apps/perun/utils';
import { TableWrapperComponent } from '@perun-web-apps/perun/table-utils';
import { TableCheckbox } from '@perun-web-apps/perun/services';
import { MemberTypePipe } from '../../pipes/member-type.pipe';
import { DisabledCandidatePipe } from '../../pipes/disabled-candidate.pipe';
import { BehaviorSubject } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AlertComponent } from '@perun-web-apps/ui/alerts';

@Component({
  imports: [
    CommonModule,
    MatCheckboxModule,
    AlertComponent,
    IsAllSelectedPipe,
    MemberStatusIconPipe,
    TableWrapperComponent,
    MatTableModule,
    MatSortModule,
    TranslateModule,
    MatTooltip,
    CheckboxLabelPipe,
    MemberStatusIconColorPipe,
    UserFullNamePipe,
    DisabledCandidateTooltipPipe,
    MasterCheckboxLabelPipe,
    DisabledCandidatePipe,
    UserVoPipe,
    MemberTypePipe,
  ],
  standalone: true,
  selector: 'app-members-candidates-list',
  templateUrl: './members-candidates-list.component.html',
  styleUrls: ['./members-candidates-list.component.scss'],
  providers: [MemberTypePipe, DisabledCandidatePipe],
})
export class MembersCandidatesListComponent implements OnInit, OnChanges, AfterViewInit {
  @ViewChild(TableWrapperComponent, { static: true }) child: TableWrapperComponent;
  @Input() members: MemberCandidate[];
  @Input() selection: SelectionModel<MemberCandidate>;
  @Input() cachedSubject: BehaviorSubject<boolean>;
  @Input() blockManualAdding = false;
  @Input() loading: boolean;
  displayedColumns: string[] = [
    'checkbox',
    'status',
    'fullName',
    'voExtSource',
    'email',
    'logins',
    'alreadyMember',
    'local',
  ];
  dataSource: MatTableDataSource<MemberCandidate> = new MatTableDataSource<MemberCandidate>([]);
  pageSizeOptions = TABLE_ITEMS_COUNT_OPTIONS;
  firstSearchDone = false;
  // contains all selected rows across all pages
  cachedSelection: SelectionModel<MemberCandidate>;
  isMasterCheckboxEnabled: boolean = true;
  tableId = 'app-members-candidates-list';

  private sort: MatSort;

  constructor(
    private memberTypePipe: MemberTypePipe,
    private disabledCandidatePipe: DisabledCandidatePipe,
    private tableCheckbox: TableCheckbox,
    private destroyRef: DestroyRef,
  ) {}

  @ViewChild(MatSort, { static: true }) set matSort(ms: MatSort) {
    this.sort = ms;
    this.setDataSource();
  }

  ngOnInit(): void {
    if (this.selection) {
      this.cachedSelection = new SelectionModel<MemberCandidate>(
        this.selection.isMultipleSelection(),
        [],
        true,
        this.selection.compareWith,
      );
      this.cachedSubject?.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((value) => {
        if (value) {
          this.cachedSelection.clear();
        }
      });
    }
  }

  ngAfterViewInit(): void {
    this.dataSource.paginator = this.child.paginator;
  }

  ngOnChanges(): void {
    if (this.members !== undefined && this.members !== null) {
      this.firstSearchDone = true;
      this.dataSource = new MatTableDataSource<MemberCandidate>(this.members);
      this.setDataSource();
    }
    if (this.dataSource.paginator) {
      this.isMasterCheckboxEnabled = this.tableCheckbox.anySelectableRows(
        this.dataSource,
        this.canBeSelected,
      );
    }
  }

  canBeSelected = (row: MemberCandidate): boolean =>
    !this.disabledCandidatePipe.transform(row, this.blockManualAdding);

  getDataForColumnFun = (data: MemberCandidate, column: string): string =>
    this.getDataForColumn(data, column);

  getExportDataForColumnFun = (data: MemberCandidate, column: string): string =>
    this.getExportDataForColumn(data, column);

  getDataForColumn(data: MemberCandidate, column: string): string {
    switch (column) {
      case 'status':
        return data.member ? (data.member.status ?? '') : '';
      case 'fullName': {
        const user = data.richUser ? data.richUser : data.candidate;
        return user.lastName ? user.lastName : (user.firstName ?? '');
      }
      case 'voExtSource':
        return data.richUser
          ? parseVo(data.richUser)
          : getExtSourceNameOrOrganizationColumn(data.candidate);
      case 'email':
        if (data.richUser || data.member) {
          return parseUserEmail(data.richUser);
        }
        return this.getEmail(data);
      case 'logins':
        return this.getLogins(data);
      case 'alreadyMember':
        return this.memberTypePipe.transform(data);
      case 'local':
        return data.richUser ? 'Local' : 'External identity';
      default:
        return data[column] as string;
    }
  }

  getExportDataForColumn(data: MemberCandidate, column: string): string {
    switch (column) {
      case 'status':
        return data.member ? (data.member.status ?? '') : '';
      case 'fullName': {
        const user = data.richUser ? data.richUser : data.candidate;
        return parseFullName(user);
      }
      case 'voExtSource':
        return data.richUser
          ? parseVo(data.richUser)
          : getExtSourceNameOrOrganizationColumn(data.candidate);
      case 'email':
        if (data.richUser || data.member) {
          return parseUserEmail(data.richUser);
        }
        return this.getEmail(data);
      case 'logins':
        return this.getLogins(data);
      case 'alreadyMember':
        return this.memberTypePipe.transform(data);
      case 'local':
        return data.richUser ? 'Local' : 'External identity';
      default:
        return data[column] as string;
    }
  }

  exportAllData(format: string): void {
    downloadData(
      getDataForExport(
        this.dataSource.filteredData,
        this.displayedColumns,
        this.getExportDataForColumnFun,
      ),
      format,
    );
  }

  exportDisplayedData(format: string): void {
    const start = this.dataSource.paginator.pageIndex * this.dataSource.paginator.pageSize;
    const end = start + this.dataSource.paginator.pageSize;
    downloadData(
      getDataForExport(
        this.dataSource
          .sortData(this.dataSource.filteredData, this.dataSource.sort)
          .slice(start, end),
        this.displayedColumns,
        this.getExportDataForColumnFun,
      ),
      format,
    );
  }

  setDataSource(): void {
    if (this.dataSource) {
      this.dataSource.sort = this.sort;

      this.dataSource.filterPredicate = (data: MemberCandidate, filter: string): boolean =>
        customDataSourceFilterPredicate(
          data,
          filter,
          this.displayedColumns,
          this.getDataForColumnFun,
        );
      this.dataSource.sortData = (data: MemberCandidate[], sort: MatSort): MemberCandidate[] =>
        customDataSourceSort(data, sort, this.getDataForColumnFun);
      this.dataSource.paginator = this.child.paginator;
    }
  }

  getEmail(memberCandidate: MemberCandidate): string {
    let email: Attribute;
    if (memberCandidate.richUser) {
      for (const attribute of memberCandidate.richUser.userAttributes) {
        if (
          attribute.namespace + ':' + attribute.friendlyName ===
          'urn:perun:user:attribute-def:def:preferredMail'
        ) {
          email = attribute;
          break;
        }
      }
      if (email?.value != null) {
        return (email.value as string).replace(',', ' ');
      }
      return '';
    } else {
      return getCandidateEmail(memberCandidate.candidate);
    }
  }

  getOrganization(candidate: Candidate): string {
    return getExtSourceNameOrOrganizationColumn(candidate);
  }

  /**
   * Gets all logins stored in user attributes
   *
   * @return users logins
   */
  getLogins(memberCandidate: MemberCandidate): string {
    if (memberCandidate.richUser) {
      return this.getLoginsForRichUser(memberCandidate.richUser);
    } else {
      let logins = this.getLoginsForCandidate(memberCandidate.candidate);
      if (logins == null || logins === '') {
        logins = memberCandidate.candidate.userExtSource.login;
      }
      return logins;
    }
  }

  getLoginsForRichUser(user: RichUser): string {
    let logins = '';
    for (const userAttribute of user.userAttributes) {
      if (userAttribute.friendlyName.startsWith('login-namespace')) {
        // process only logins which are not null
        if (userAttribute.value != null) {
          // append comma
          if (logins.length > 0) {
            logins += ', ';
          }
          // parse login namespace
          const parsedNamespace: string = userAttribute.friendlyName.substring(16);
          logins += parsedNamespace + ': ' + (userAttribute.value as string);
        }
      }
    }
    return logins;
  }

  getLoginsForCandidate(candidate: Candidate): string {
    const attributesNamespace = 49;
    let logins = '';
    for (const prop in candidate.attributes) {
      if (Object.prototype.hasOwnProperty.call(candidate.attributes, prop)) {
        if (prop.includes('urn:perun:user:attribute-def:def:login-namespace:')) {
          if (candidate.attributes[prop] != null) {
            if (logins.length > 0) {
              logins += ', ';
            }
            // parse login namespace
            const parsedNamespace = prop.substring(attributesNamespace);
            logins += parsedNamespace + ': ' + candidate.attributes[prop];
          }
        }
      }
    }
    return logins;
  }

  itemSelectionToggle(item: MemberCandidate): void {
    this.selection.toggle(item);
    this.cachedSelection.toggle(item);
  }

  isAllSelected(): boolean {
    return this.tableCheckbox.isAllSelected(
      this.selection.selected.length,
      this.dataSource,
      this.canBeSelected,
    );
  }

  masterToggle(): void {
    this.tableCheckbox.masterToggle(
      this.isAllSelected(),
      this.selection,
      this.cachedSelection,
      '',
      this.dataSource,
      this.sort,
      this.child.paginator.pageSize,
      this.child.paginator.pageIndex,
      true,
      this.canBeSelected,
    );
  }

  pageChanged(): void {
    if (this.cachedSelection && this.dataSource.paginator) {
      this.isMasterCheckboxEnabled = this.tableCheckbox.anySelectableRows(
        this.dataSource,
        this.canBeSelected,
      );
      this.tableCheckbox.selectCachedDataOnPage(
        this.dataSource,
        this.selection,
        this.cachedSelection,
        this.selection.compareWith,
      );
    }
  }
}
