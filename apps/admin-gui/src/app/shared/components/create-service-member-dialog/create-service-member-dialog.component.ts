import { MatTooltip } from '@angular/material/tooltip';
import { MatListItem, MatListModule } from '@angular/material/list';
import { MembersListComponent } from '@perun-web-apps/perun/components';
import { LoadingDialogComponent, LoadingTableComponent } from '@perun-web-apps/ui/loaders';

import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { CommonModule } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  Inject,
  OnInit,
  ViewChild,
} from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import {
  Candidate,
  ExtSource,
  Member,
  MembersManagerService,
  RichMember,
  RichUser,
  UserExtSource,
  UsersManagerService,
  Vo,
} from '@perun-web-apps/perun/openapi';
import {
  ApiRequestConfigurationService,
  FindSponsorsService,
  GuiAuthResolver,
  NotificatorService,
  StoreService,
} from '@perun-web-apps/perun/services';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import {
  FormBuilder,
  FormControl,
  ReactiveFormsModule,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { SelectionModel } from '@angular/cdk/collections';
import { CustomValidators, emailRegexString } from '@perun-web-apps/perun/utils';
import { loginPasswordAsyncValidator } from '@perun-web-apps/perun/namespace-password-form';
import { MatStep, MatStepLabel, MatStepper } from '@angular/material/stepper';
import { LoaderDirective } from '@perun-web-apps/perun/directives';
import { LoginPasswordFormWithGenerateOptionComponent } from '../login-password-form-with-generate-option/login-password-form-with-generate-option.component';
import { UserFullNamePipe } from '@perun-web-apps/perun/pipes';
import { AlertComponent } from '@perun-web-apps/ui/alerts';

export interface CreateServiceMemberDialogData {
  vo: Vo;
  theme: string;
}

export interface CreateServiceMemberDialogResult {
  result: boolean;
  sponsor: boolean;
  voSponsors?: RichUser[];
  findSponsorsAuth?: boolean;
  serviceMemberId?: number;
}

@Component({
  imports: [
    CommonModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    ReactiveFormsModule,
    MatDialogModule,
    AlertComponent,
    LoadingDialogComponent,
    MembersListComponent,
    MatListModule,
    MatListItem,
    TranslateModule,
    MatTooltip,
    MatStepLabel,
    LoaderDirective,
    LoginPasswordFormWithGenerateOptionComponent,
    MatStep,
    MatStepper,
    LoadingTableComponent,
    UserFullNamePipe,
  ],
  standalone: true,
  selector: 'app-create-service-member-dialog',
  templateUrl: './create-service-member-dialog.component.html',
  styleUrls: ['./create-service-member-dialog.component.scss'],
})
export class CreateServiceMemberDialogComponent implements OnInit, AfterViewInit {
  @ViewChild('stepper') stepper: MatStepper;
  firstFormGroup = this._formBuilder.group({
    nameCtrl: ['', Validators.required],
    emailCtrl: ['', [Validators.required, Validators.pattern(emailRegexString)]],
    subjectCtrl: [''],
    issuerCtrl: [''],
  });
  secondFormGroup = this._formBuilder.group(
    {
      namespaceCtrl: ['Not selected'],
      loginCtrl: [
        '',
        [
          Validators.pattern('^[a-z][a-z0-9_-]+$'),
          Validators.maxLength(15),
          Validators.minLength(2),
        ],
      ],
      passwordCtrl: [
        '',
        Validators.required,
        [loginPasswordAsyncValidator(null, this.usersManagerService, this.apiRequestConfiguration)],
      ],
      passwordAgainCtrl: [''],
      generatePasswordCtrl: [true],
    },
    {
      validators: CustomValidators.passwordMatchValidator as ValidatorFn,
    },
  );

  parsedRules: Map<string, { login: string }> = new Map<string, { login: string }>();

  loading: boolean;
  theme: string;
  firstSearchDone = false;
  searchCtrl = new FormControl('');
  members: RichMember[] = [];
  selection = new SelectionModel<RichMember>(
    true,
    [],
    true,
    (richMember1, richMember2) => richMember1.id === richMember2.id,
  );
  assignedMembers: RichMember[] = [];
  candidate: Candidate = { beanName: '', id: 0 };
  successMessageMember = '';
  successMessagePwd = '';
  processing = false;
  sponsorshipEnabled = false;
  setSponsorshipAuth: boolean;
  findSponsorsAuth: boolean;
  voSponsors: RichUser[] = [];

  constructor(
    private dialogRef: MatDialogRef<CreateServiceMemberDialogComponent>,
    @Inject(MAT_DIALOG_DATA) private data: CreateServiceMemberDialogData,
    private membersManagerService: MembersManagerService,
    private usersManagerService: UsersManagerService,
    private notificator: NotificatorService,
    private translate: TranslateService,
    private store: StoreService,
    private apiRequestConfiguration: ApiRequestConfigurationService,
    private _formBuilder: FormBuilder,
    private cd: ChangeDetectorRef,
    private authResolver: GuiAuthResolver,
    private findSponsors: FindSponsorsService,
  ) {
    translate
      .get('DIALOGS.CREATE_SERVICE_MEMBER.SUCCESS_MEMBER')
      .subscribe((m: string) => (this.successMessageMember = m));
    translate
      .get('DIALOGS.CREATE_SERVICE_MEMBER.SUCCESS_PWD')
      .subscribe((m: string) => (this.successMessagePwd = m));
  }

  ngAfterViewInit(): void {
    this.cd.detectChanges();
  }

  ngOnInit(): void {
    this.theme = this.data.theme;
    this.sponsorshipEnabled = this.store.getProperty('enable_sponsorships');
    const user = this.store.getPerunPrincipal().user;
    this.membersManagerService.getMembersByUser(user.id).subscribe((members) => {
      let tempMember: RichMember = {} as RichMember;
      for (const member of members) {
        if (member.voId === this.data.vo.id) {
          tempMember = member as RichMember;
        }
      }
      tempMember['user'] = user;
      this.assignedMembers.push(tempMember);
    });

    if (this.sponsorshipEnabled) {
      this.setSponsorshipAuth = this.authResolver.isAuthorized(
        'setSponsorshipForMember_Member_User_LocalDate_policy',
        [this.data.vo, this.store.getPerunPrincipal().user],
      );

      this.findSponsorsAuth = this.findSponsors.findSponsorsAuth(this.data.vo);
      if (this.findSponsorsAuth) {
        this.findSponsors.getRichSponsors(this.data.vo.id).subscribe((sponsors) => {
          this.voSponsors = sponsors;
        });
      }
    }

    this.secondFormGroup.get('loginCtrl')?.valueChanges.subscribe(() => {
      this.secondFormGroup.get('passwordCtrl')?.updateValueAndValidity({ onlySelf: true });
    });
  }

  onCreate(sponsor: boolean): void {
    this.processing = true;
    this.candidate['firstName'] = '';
    this.candidate['lastName'] = this.firstFormGroup.value.nameCtrl;
    this.candidate['attributes'] = {};
    this.candidate['attributes']['urn:perun:member:attribute-def:def:mail'] =
      this.firstFormGroup.value.emailCtrl;
    const subject = this.firstFormGroup.value.subjectCtrl;
    if (subject) {
      this.candidate['userExtSource'] = {} as UserExtSource;
      this.candidate['userExtSource']['login'] = subject;
      this.candidate['userExtSource']['loa'] = 0;
      this.candidate['userExtSource']['extSource'] = {} as ExtSource;
      this.candidate['userExtSource']['extSource']['name'] = this.firstFormGroup.value.issuerCtrl;
      this.candidate['userExtSource']['extSource']['type'] =
        'cz.metacentrum.perun.core.impl.ExtSourceX509';
    }

    const namespace = this.secondFormGroup.value.namespaceCtrl.toLowerCase();
    const rules = this.parsedRules.get(namespace);
    const namespaceUrn = `urn:perun:user:attribute-def:def:login-namespace:${namespace}`;
    if (this.secondFormGroup.value.namespaceCtrl !== 'Not selected' && rules.login === 'disabled') {
      this.usersManagerService
        .generateAccountForName(namespace, this.firstFormGroup.value.nameCtrl)
        .subscribe({
          next: (params) => {
            this.candidate['attributes'][namespaceUrn] = params[namespaceUrn];
            this.createSpecificMember(sponsor);
          },
          error: () => (this.processing = false),
        });
    } else {
      if (this.secondFormGroup.value.namespaceCtrl !== 'Not selected') {
        this.candidate['attributes'][namespaceUrn] = this.secondFormGroup.value.loginCtrl;
      }
      this.createSpecificMember(sponsor);
    }
  }

  createSpecificMember(sponsor: boolean): void {
    this.membersManagerService
      .createSpecificMember({
        vo: this.data.vo.id,
        specificUserType: 'SERVICE',
        specificUserOwners: this.assignedMembers.map((m) => m.user),
        candidate: this.candidate,
      })
      .subscribe({
        next: (member) => {
          this.membersManagerService.validateMemberAsync(member.id).subscribe({
            next: (mem) => {
              this.notificator.showSuccess(this.successMessageMember);
              if (this.secondFormGroup.value.namespaceCtrl !== 'Not selected') {
                this.setPassword(mem, this.secondFormGroup.value.generatePasswordCtrl, sponsor);
              } else {
                this.dialogRef.close({
                  result: true,
                  sponsor: sponsor,
                  voSponsors: this.voSponsors,
                  findSponsorsAuth: this.findSponsorsAuth,
                  serviceMemberId: member.id,
                });
              }
            },
            error: () => (this.processing = false),
          });
        },
        error: () => (this.processing = false),
      });
  }

  setPassword(member: Member, generateRandom: boolean, sponsor: boolean): void {
    const namespace: string = this.secondFormGroup.value.namespaceCtrl.toLowerCase();
    const password: string = this.secondFormGroup.value.passwordCtrl;
    if (generateRandom) {
      if (this.parsedRules.get(namespace).login === 'disabled') {
        this.validateMember(member.id, sponsor);
        return; // password already set when account was generated
      }
      this.usersManagerService.reserveRandomPassword(member.userId, namespace).subscribe({
        next: () => {
          this.usersManagerService.validatePasswordForUser(member.userId, namespace).subscribe({
            next: () => {
              this.validateMember(member.id, sponsor, false);
            },
            error: () => {
              this.processing = false;
            },
          });
        },
        error: () => {
          this.processing = false;
        },
      });
    } else {
      this.usersManagerService
        .reservePasswordForUser({ user: member.userId, namespace: namespace, password: password })
        .subscribe({
          next: () => {
            this.usersManagerService.validatePasswordForUser(member.userId, namespace).subscribe({
              next: () => {
                this.validateMember(member.id, sponsor);
              },
              error: () => {
                this.processing = false;
                this.dialogRef.close({
                  result: true,
                  sponsor: sponsor,
                  voSponsors: this.voSponsors,
                  findSponsorsAuth: this.findSponsorsAuth,
                  serviceMemberId: member.id,
                });
              },
            });
          },
          error: () => {
            this.processing = false;
            this.dialogRef.close({
              result: true,
              sponsor: sponsor,
              voSponsors: this.voSponsors,
              findSponsorsAuth: this.findSponsorsAuth,
              serviceMemberId: member.id,
            });
          },
        });
    }
  }

  validateMember(memberId: number, sponsor: boolean, showNotification = true): void {
    this.membersManagerService.validateMemberAsync(memberId).subscribe({
      next: () => {
        if (showNotification) {
          this.notificator.showSuccess(this.successMessagePwd);
        }
        this.dialogRef.close({
          result: true,
          sponsor: sponsor,
          voSponsors: this.voSponsors,
          findSponsorsAuth: this.findSponsorsAuth,
          serviceMemberId: memberId,
        });
      },
      error: () => {
        this.processing = false;
      },
    });
  }

  onCancel(): void {
    this.dialogRef.close({ result: false, sponsor: false });
  }

  onSearchByString(): void {
    this.loading = true;
    this.firstSearchDone = true;
    this.membersManagerService
      .findCompleteRichMembersForVo(this.data.vo.id, [''], this.searchCtrl.value.trim())
      .subscribe((members) => {
        this.members = members.filter((m) => !m.user.specificUser);
        this.loading = false;
      });
  }

  addUsers(): void {
    const temp = this.assignedMembers.map((m) => m.id);
    this.selection.selected.forEach((member) => {
      if (!temp.includes(member.id)) {
        this.assignedMembers.push(member);
      }
    });
    this.selection.clear();
  }

  removeUser(member: RichMember): void {
    this.assignedMembers = this.assignedMembers.filter((m) => m.id !== member.id);
  }

  isRemoveDisabled(member: RichMember): boolean {
    return this.assignedMembers.length === 1 || (this.isActor(member) && this.isPasswordSet());
  }

  removeTooltipKey(member: RichMember): string {
    return this.isActor(member) && this.isPasswordSet()
      ? 'DIALOGS.CREATE_SERVICE_MEMBER.MUST_REMAIN_ASSOCIATED'
      : 'DIALOGS.CREATE_SERVICE_MEMBER.MINIMAL_USERS';
  }

  getStepperNextConditions(): boolean {
    switch (this.stepper.selectedIndex) {
      case 0:
        return this.firstFormGroup.invalid || this.firstFormGroup.pending;
      case 1:
        return this.secondFormGroup.invalid || this.secondFormGroup.pending;
      case 2:
        return this.selection.selected.length > 0;
      default:
        return false;
    }
  }

  stepperPrevious(): void {
    this.stepper.previous();
  }

  stepperNext(): void {
    this.stepper.next();
  }

  private isActor(member: RichMember): boolean {
    return member.user.id === this.store.getPerunPrincipal().user.id;
  }

  private isPasswordSet(): boolean {
    return this.secondFormGroup.value.namespaceCtrl !== 'Not selected';
  }
}
